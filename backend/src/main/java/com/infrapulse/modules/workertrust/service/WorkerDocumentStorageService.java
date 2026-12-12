package com.infrapulse.modules.workertrust.service;

import com.infrapulse.common.exception.BadRequestException;
import com.infrapulse.common.exception.ResourceNotFoundException;
import jakarta.annotation.PostConstruct;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.MalformedURLException;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.security.DigestInputStream;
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

    private final Path rootLocation;
    private final byte[] aesKeyBytes;
    private final SecureRandom secureRandom = new SecureRandom();

    public WorkerDocumentStorageService(
        @Value("${workertrust.storage.local-dir:uploads/workertrust}") String localDir,
        @Value("${security.jwt.secret:infrapulse-super-secure-production-jwt-signing-secret-key-256-bits-minimum!}") String encryptionSeed
    ) {
        this.rootLocation = Paths.get(localDir).toAbsolutePath().normalize();
        this.aesKeyBytes = deriveAes256Key(encryptionSeed);
    }

    @PostConstruct
    public void init() {
        try {
            Files.createDirectories(rootLocation);
            log.info("Initialized WorkerTrust document vault directory at: {}", rootLocation);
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

            MessageDigest md = MessageDigest.getInstance("SHA-256");
            long bytesWritten;
            try (InputStream is = file.getInputStream();
                 DigestInputStream dis = new DigestInputStream(is, md);
                 OutputStream os = Files.newOutputStream(targetPath, StandardOpenOption.CREATE, StandardOpenOption.WRITE)) {
                bytesWritten = dis.transferTo(os);
            }

            String sha256 = HexFormat.of().formatHex(md.digest());
            return new StoredDocument(
                relativePath,
                sha256,
                bytesWritten,
                contentType,
                sanitizeOriginalFilename(file.getOriginalFilename())
            );
        } catch (BadRequestException e) {
            throw e;
        } catch (Exception e) {
            throw new RuntimeException("Failed to persist document securely in vault", e);
        }
    }

    public Resource loadAsResource(String storageKey) {
        if (storageKey == null || storageKey.isBlank()) {
            throw new ResourceNotFoundException("Stored document binary not available");
        }
        try {
            Path filePath = rootLocation.resolve(storageKey).normalize();
            if (!filePath.startsWith(rootLocation) || !Files.exists(filePath)) {
                throw new ResourceNotFoundException("Stored document file does not exist");
            }
            Resource resource = new UrlResource(filePath.toUri());
            if (!resource.exists() || !resource.isReadable()) {
                throw new ResourceNotFoundException("Stored document file is unreadable");
            }
            return resource;
        } catch (MalformedURLException e) {
            throw new ResourceNotFoundException("Invalid stored document location");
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
        return Paths.get(raw).getFileName().toString().replaceAll("[^a-zA-Z0-9._-]", "_");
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
