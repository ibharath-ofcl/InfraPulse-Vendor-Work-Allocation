package com.infrapulse.modules.workertrust.service;

import com.infrapulse.common.exception.BadRequestException;
import com.infrapulse.common.exception.ResourceNotFoundException;
import com.infrapulse.modules.evidence.model.StorageProvider;
import com.infrapulse.modules.evidence.storage.FileRegistryService;
import jakarta.annotation.PostConstruct;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.env.Environment;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.MalformedURLException;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.*;

@Service
public class WorkerDocumentStorageService {

    private static final Logger log = LoggerFactory.getLogger(WorkerDocumentStorageService.class);

    private static final Set<String> ALLOWED_DOC_TYPES = Set.of(
        "application/pdf",
        "image/jpeg",
        "image/png",
        "image/webp"
    );

    private static final Set<String> ALLOWED_IMAGE_TYPES = Set.of(
        "image/jpeg",
        "image/png",
        "image/webp"
    );

    private static final int GCM_IV_LENGTH = 12;
    private static final int GCM_TAG_BITS = 128;
    private static final byte[] ENCRYPTED_FILE_MAGIC = new byte[]{'I', 'P', 'E', 'N', 'C', '0', '1', 0};
    private static final String DEFAULT_LOCAL_DEV_SEED = "infrapulse-local-dev-only-workertrust-vault-seed-do-not-use-in-prod";

    private final Path rootLocation;
    private final byte[] aesKeyBytes;
    private final boolean encryptAtRest;
    private final SecureRandom secureRandom = new SecureRandom();
    private FileRegistryService fileRegistryService;

    @Autowired
    public WorkerDocumentStorageService(
        @Value("${workertrust.storage.local-dir:uploads/workertrust}") String localDir,
        @Value("${workertrust.storage.encryption-key:}") String dedicatedEncryptionKey,
        @Value("${workertrust.storage.encrypt-at-rest:true}") boolean encryptAtRest,
        Environment environment
    ) {
        this.rootLocation = Paths.get(localDir).toAbsolutePath().normalize();
        this.encryptAtRest = encryptAtRest;
        boolean prodOrStaging = environment != null && Arrays.stream(environment.getActiveProfiles())
            .anyMatch(p -> "prod".equalsIgnoreCase(p) || "staging".equalsIgnoreCase(p));

        String seed = dedicatedEncryptionKey != null ? dedicatedEncryptionKey.trim() : "";
        if (seed.isEmpty()) {
            if (prodOrStaging) {
                throw new IllegalStateException(
                    "WORKERTRUST_STORAGE_ENCRYPTION_KEY is mandatory in staging/prod profiles and must not rely on default secrets."
                );
            }
            seed = DEFAULT_LOCAL_DEV_SEED;
            log.warn("workertrust.storage.encryption-key not set; using non-JWT local development vault seed.");
        }
        this.aesKeyBytes = deriveAes256Key(seed);
    }

    public WorkerDocumentStorageService(String localDir, String dedicatedEncryptionKey) {
        this.rootLocation = Paths.get(localDir).toAbsolutePath().normalize();
        this.encryptAtRest = true;
        String seed = (dedicatedEncryptionKey != null && !dedicatedEncryptionKey.isBlank())
            ? dedicatedEncryptionKey.trim()
            : DEFAULT_LOCAL_DEV_SEED;
        this.aesKeyBytes = deriveAes256Key(seed);
    }

    @Autowired(required = false)
    public void setFileRegistryService(FileRegistryService fileRegistryService) {
        this.fileRegistryService = fileRegistryService;
    }

    @PostConstruct
    public void init() {
        try {
            Files.createDirectories(rootLocation);
            log.info("Initialized WorkerTrust document vault directory at: {} (encryptAtRest={})", rootLocation, encryptAtRest);
        } catch (IOException e) {
            throw new RuntimeException("Could not initialize WorkerTrust storage directory", e);
        }
    }

    public StoredDocument storeDocument(MultipartFile file, String workerCode, boolean photoOnly, int maxMb) {
        if (file == null || file.isEmpty()) {
            throw new BadRequestException("Uploaded file cannot be empty");
        }

        long maxBytes = (long) Math.max(1, maxMb) * 1024L * 1024L;
        if (file.getSize() > maxBytes) {
            throw new BadRequestException("File exceeds maximum permitted size of " + maxMb + " MB");
        }

        String contentType = file.getContentType() != null ? file.getContentType().toLowerCase(Locale.ROOT) : "";
        Set<String> allowed = photoOnly ? ALLOWED_IMAGE_TYPES : ALLOWED_DOC_TYPES;
        if (!allowed.contains(contentType)) {
            throw new BadRequestException("Unsupported file type '" + contentType + "'. Allowed: " + String.join(", ", allowed));
        }

        String ext = extensionFor(file.getOriginalFilename(), contentType);
        String safeCode = workerCode.replaceAll("[^a-zA-Z0-9_-]", "_");
        String fileName = UUID.randomUUID() + ext;
        String relativePath = safeCode + "/" + fileName;

        Path targetDir = rootLocation.resolve(safeCode).normalize();
        if (!targetDir.startsWith(rootLocation)) {
            throw new BadRequestException("Invalid storage path");
        }

        try {
            Files.createDirectories(targetDir);
            Path targetPath = targetDir.resolve(fileName).normalize();
            if (!targetPath.startsWith(rootLocation)) {
                throw new BadRequestException("Invalid target storage path");
            }

            byte[] plainBytes;
            try (InputStream is = file.getInputStream()) {
                plainBytes = is.readAllBytes();
            }
            String sha256 = HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(plainBytes));
            byte[] payloadToWrite = encryptAtRest ? encryptBytes(plainBytes) : plainBytes;
            Files.write(targetPath, payloadToWrite, StandardOpenOption.CREATE, StandardOpenOption.TRUNCATE_EXISTING);

            String safeOriginal = sanitizeOriginalFilename(file.getOriginalFilename());
            if (fileRegistryService != null) {
                try {
                    fileRegistryService.registerFile(
                        safeOriginal,
                        StorageProvider.LOCAL,
                        "workertrust/" + relativePath,
                        contentType,
                        plainBytes.length,
                        sha256,
                        "WORKERTRUST",
                        safeCode,
                        null,
                        null,
                        "CONFIDENTIAL_PII",
                        encryptAtRest
                    );
                } catch (Exception regEx) {
                    log.debug("Deferred file registry entry for workertrust key={}: {}", relativePath, regEx.getMessage());
                }
            }

            return new StoredDocument(
                relativePath,
                sha256,
                plainBytes.length,
                contentType,
                safeOriginal
            );
        } catch (BadRequestException e) {
            throw e;
        } catch (Exception e) {
            throw new RuntimeException("Failed to persist document securely in vault", e);
        }
    }

    public Resource loadAsResource(String storageKey) {
        if (storageKey == null || storageKey.isBlank() || storageKey.contains("..")) {
            throw new ResourceNotFoundException("Stored document binary not available");
        }
        try {
            Path filePath = rootLocation.resolve(storageKey).normalize();
            if (!filePath.startsWith(rootLocation) || !Files.exists(filePath)) {
                throw new ResourceNotFoundException("Stored document file does not exist");
            }
            byte[] raw = Files.readAllBytes(filePath);
            if (isEncryptedPayload(raw)) {
                byte[] decrypted = decryptBytes(raw);
                return new ByteArrayResource(decrypted);
            }
            Resource resource = new UrlResource(filePath.toUri());
            if (!resource.exists() || !resource.isReadable()) {
                throw new ResourceNotFoundException("Stored document file is unreadable");
            }
            return resource;
        } catch (MalformedURLException e) {
            throw new ResourceNotFoundException("Invalid stored document location");
        } catch (IOException e) {
            throw new ResourceNotFoundException("Unable to read stored document file");
        }
    }

    public String encryptSensitiveReference(String rawReference) {
        if (rawReference == null || rawReference.isBlank()) {
            return null;
        }
        try {
            byte[] iv = new byte[GCM_IV_LENGTH];
            secureRandom.nextBytes(iv);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, new SecretKeySpec(aesKeyBytes, "AES"), new GCMParameterSpec(GCM_TAG_BITS, iv));
            byte[] cipherBytes = cipher.doFinal(rawReference.trim().getBytes(StandardCharsets.UTF_8));
            byte[] combined = new byte[iv.length + cipherBytes.length];
            System.arraycopy(iv, 0, combined, 0, iv.length);
            System.arraycopy(cipherBytes, 0, combined, iv.length, cipherBytes.length);
            return "ENC:AES256GCM:" + Base64.getEncoder().encodeToString(combined);
        } catch (Exception e) {
            throw new IllegalStateException("Failed to encrypt identity verification reference", e);
        }
    }

    private byte[] encryptBytes(byte[] plainBytes) {
        try {
            byte[] iv = new byte[GCM_IV_LENGTH];
            secureRandom.nextBytes(iv);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, new SecretKeySpec(aesKeyBytes, "AES"), new GCMParameterSpec(GCM_TAG_BITS, iv));
            byte[] cipherBytes = cipher.doFinal(plainBytes);
            ByteArrayOutputStream out = new ByteArrayOutputStream(ENCRYPTED_FILE_MAGIC.length + iv.length + cipherBytes.length);
            out.writeBytes(ENCRYPTED_FILE_MAGIC);
            out.writeBytes(iv);
            out.writeBytes(cipherBytes);
            return out.toByteArray();
        } catch (Exception e) {
            throw new IllegalStateException("Failed encrypting worker document binary", e);
        }
    }

    private byte[] decryptBytes(byte[] encrypted) {
        try {
            int headerLen = ENCRYPTED_FILE_MAGIC.length;
            byte[] iv = Arrays.copyOfRange(encrypted, headerLen, headerLen + GCM_IV_LENGTH);
            byte[] cipherBytes = Arrays.copyOfRange(encrypted, headerLen + GCM_IV_LENGTH, encrypted.length);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE, new SecretKeySpec(aesKeyBytes, "AES"), new GCMParameterSpec(GCM_TAG_BITS, iv));
            return cipher.doFinal(cipherBytes);
        } catch (Exception e) {
            throw new IllegalStateException("Failed decrypting worker document binary", e);
        }
    }

    private boolean isEncryptedPayload(byte[] bytes) {
        if (bytes == null || bytes.length <= ENCRYPTED_FILE_MAGIC.length + GCM_IV_LENGTH) {
            return false;
        }
        for (int i = 0; i < ENCRYPTED_FILE_MAGIC.length; i++) {
            if (bytes[i] != ENCRYPTED_FILE_MAGIC[i]) {
                return false;
            }
        }
        return true;
    }

    private byte[] deriveAes256Key(String seed) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            return md.digest(seed.getBytes(StandardCharsets.UTF_8));
        } catch (Exception e) {
            throw new IllegalStateException("SHA-256 unavailable for key derivation", e);
        }
    }

    private String sanitizeOriginalFilename(String raw) {
        if (raw == null || raw.isBlank()) return "document.bin";
        return Paths.get(raw.replace('\\', '/')).getFileName().toString().replaceAll("[^a-zA-Z0-9._-]", "_");
    }

    private String extensionFor(String originalFilename, String contentType) {
        return switch (contentType) {
            case "application/pdf" -> ".pdf";
            case "image/png" -> ".png";
            case "image/webp" -> ".webp";
            default -> ".jpg";
        };
    }

    public record StoredDocument(
        String storageKey,
        String sha256Checksum,
        long fileSize,
        String contentType,
        String originalFilename
    ) {}
}
