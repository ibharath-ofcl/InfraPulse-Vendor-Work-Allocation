package com.infrapulse.modules.smartbid.service;

import com.infrapulse.common.exception.BadRequestException;
import com.infrapulse.common.exception.ResourceNotFoundException;
import com.infrapulse.modules.evidence.model.StorageProvider;
import com.infrapulse.modules.evidence.storage.FileRegistryService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.security.DigestInputStream;
import java.security.MessageDigest;
import java.util.Set;
import java.util.UUID;

@Service
public class SmartBidDocumentStorageService {

    private static final Set<String> ALLOWED_CONTENT_TYPES = Set.of(
        "application/pdf",
        "text/csv",
        "text/plain",
        "application/vnd.ms-excel",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "image/jpeg",
        "image/png",
        "image/webp"
    );

    private static final Logger log = LoggerFactory.getLogger(SmartBidDocumentStorageService.class);

    private final Path baseDir;
    private final long maxFileSizeBytes;
    private FileRegistryService fileRegistryService;

    @Autowired(required = false)
    public void setFileRegistryService(FileRegistryService fileRegistryService) {
        this.fileRegistryService = fileRegistryService;
    }

    public SmartBidDocumentStorageService(
        @Value("${smartbid.storage.local-dir:uploads/smartbid}") String localDir,
        @Value("${smartbid.validation.max-file-size:15728640}") long maxFileSizeBytes
    ) {
        this.baseDir = Paths.get(localDir).toAbsolutePath().normalize();
        this.maxFileSizeBytes = maxFileSizeBytes;
        try {
            Files.createDirectories(this.baseDir);
        } catch (IOException e) {
            throw new IllegalStateException("Could not initialize SmartBid document directory", e);
        }
    }

    public StoredDocResult storeDocument(MultipartFile file, String scopeFolder) {
        if (file == null || file.isEmpty()) {
            throw new BadRequestException("Uploaded document file must not be empty");
        }
        if (file.getSize() > maxFileSizeBytes) {
            throw new BadRequestException("File exceeds maximum allowed size of " + (maxFileSizeBytes / (1024 * 1024)) + " MB");
        }

        String contentType = file.getContentType() != null ? file.getContentType().toLowerCase() : "application/octet-stream";
        String originalName = file.getOriginalFilename() != null ? Paths.get(file.getOriginalFilename()).getFileName().toString() : "document.bin";
        String lowerName = originalName.toLowerCase();
        boolean extensionAllowed = lowerName.endsWith(".pdf") || lowerName.endsWith(".csv") || lowerName.endsWith(".txt")
            || lowerName.endsWith(".xlsx") || lowerName.endsWith(".xls")
            || lowerName.endsWith(".jpg") || lowerName.endsWith(".jpeg") || lowerName.endsWith(".png") || lowerName.endsWith(".webp");

        if (!ALLOWED_CONTENT_TYPES.contains(contentType) && !extensionAllowed) {
            throw new BadRequestException("Unsupported file type: " + contentType + ". Allowed: PDF, CSV, XLSX, TXT, JPG, PNG, WEBP");
        }

        String sanitizedScope = scopeFolder.replaceAll("[^a-zA-Z0-9_-]", "_");
        String safeFileName = UUID.randomUUID() + "-" + originalName.replaceAll("[^a-zA-Z0-9._-]", "_");
        Path scopeDir = this.baseDir.resolve(sanitizedScope).normalize();
        if (!scopeDir.startsWith(this.baseDir)) {
            throw new BadRequestException("Invalid storage scope path");
        }

        try {
            Files.createDirectories(scopeDir);
            Path target = scopeDir.resolve(safeFileName).normalize();
            if (!target.startsWith(this.baseDir)) {
                throw new BadRequestException("Path traversal blocked");
            }

            MessageDigest md = MessageDigest.getInstance("SHA-256");
            try (InputStream is = file.getInputStream(); DigestInputStream dis = new DigestInputStream(is, md)) {
                Files.copy(dis, target, StandardCopyOption.REPLACE_EXISTING);
            }
            String hash = toHex(md.digest());
            String storageKey = sanitizedScope + "/" + safeFileName;
            if (fileRegistryService != null) {
                try {
                    fileRegistryService.registerFile(
                        originalName,
                        StorageProvider.LOCAL,
                        "smartbid/" + storageKey,
                        contentType,
                        file.getSize(),
                        hash,
                        "SMARTBID",
                        sanitizedScope,
                        null,
                        null,
                        "INTERNAL_RESTRICTED",
                        false
                    );
                } catch (Exception regEx) {
                    log.debug("Skipped SmartBid registry persistence for {}: {}", storageKey, regEx.getMessage());
                }
            }
            return new StoredDocResult(originalName, contentType, file.getSize(), storageKey, hash);
        } catch (BadRequestException e) {
            throw e;
        } catch (Exception e) {
            throw new IllegalStateException("Failed to persist SmartBid document", e);
        }
    }

    public Resource loadAsResource(String storageKey) {
        try {
            Path resolved = this.baseDir.resolve(storageKey).normalize();
            if (!resolved.startsWith(this.baseDir) || !Files.exists(resolved)) {
                throw new ResourceNotFoundException("Document binary not found: " + storageKey);
            }
            return new UrlResource(resolved.toUri());
        } catch (ResourceNotFoundException e) {
            throw e;
        } catch (Exception e) {
            throw new ResourceNotFoundException("Unable to read document: " + storageKey);
        }
    }

    private String toHex(byte[] bytes) {
        StringBuilder sb = new StringBuilder(bytes.length * 2);
        for (byte b : bytes) {
            sb.append(String.format("%02x", b));
        }
        return sb.toString();
    }

    public record StoredDocResult(
        String fileName,
        String contentType,
        long sizeBytes,
        String storageKey,
        String sha256Hash
    ) {}
}
