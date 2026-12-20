package com.infrapulse.modules.intelligence.contract.service;

import com.infrapulse.common.exception.ApiException;
import jakarta.annotation.PostConstruct;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.net.MalformedURLException;
import java.nio.file.*;
import java.security.MessageDigest;
import java.util.HexFormat;
import java.util.UUID;

@Service
public class ContractDocumentStorageService {

    private static final Logger log = LoggerFactory.getLogger(ContractDocumentStorageService.class);

    private final Path rootLocation;

    public ContractDocumentStorageService(@Value("${contract.storage.local-dir:uploads/contracts}") String localDir) {
        this.rootLocation = Paths.get(localDir).toAbsolutePath().normalize();
    }

    @PostConstruct
    public void init() {
        try {
            Files.createDirectories(rootLocation);
            log.info("Initialized Contract Intelligence document storage at: {}", rootLocation);
        } catch (IOException e) {
            throw new IllegalStateException("Could not create contract document directory", e);
        }
    }

    public StoredContractFile storeBytes(String contractId, String rawFilename, byte[] bytes) {
        if (bytes == null || bytes.length == 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Uploaded contract document content cannot be empty");
        }
        String sanitizedContract = sanitizeSegment(contractId);
        String sanitizedFilename = sanitizeFilename(rawFilename);
        String storedFileName = UUID.randomUUID() + "-" + sanitizedFilename;
        String relativeKey = "contracts/" + sanitizedContract + "/" + storedFileName;

        Path contractDir = rootLocation.resolve("contracts").resolve(sanitizedContract).normalize();
        if (!contractDir.startsWith(rootLocation)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid contract storage path");
        }

        try {
            Files.createDirectories(contractDir);
            Path targetPath = contractDir.resolve(storedFileName).normalize();
            if (!targetPath.startsWith(rootLocation)) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Blocked contract storage path traversal");
            }
            Files.write(targetPath, bytes, StandardOpenOption.CREATE, StandardOpenOption.TRUNCATE_EXISTING);
            String sha256 = HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(bytes));
            return new StoredContractFile(relativeKey, sanitizedFilename, bytes.length, sha256);
        } catch (ApiException e) {
            throw e;
        } catch (Exception e) {
            throw new IllegalStateException("Failed to persist contract document binary to storage", e);
        }
    }

    public Resource loadAsResource(String storageKey) {
        if (storageKey == null || storageKey.isBlank() || storageKey.contains("..")) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid contract document storage key");
        }
        try {
            Path resolved = rootLocation.resolve(storageKey).normalize();
            if (!resolved.startsWith(rootLocation) || !Files.exists(resolved)) {
                throw new ApiException(HttpStatus.NOT_FOUND, "Stored contract document binary not found");
            }
            Resource resource = new UrlResource(resolved.toUri());
            if (!resource.exists() || !resource.isReadable()) {
                throw new ApiException(HttpStatus.NOT_FOUND, "Stored contract document is unreadable");
            }
            return resource;
        } catch (MalformedURLException e) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "Invalid contract document location");
        }
    }

    private String sanitizeSegment(String value) {
        if (value == null || value.isBlank()) return "unassigned";
        return value.replaceAll("[^a-zA-Z0-9_-]", "_");
    }

    private String sanitizeFilename(String rawFilename) {
        if (rawFilename == null || rawFilename.isBlank()) {
            return "contract_specs.txt";
        }
        String leaf = Paths.get(rawFilename.replace('\\', '/')).getFileName().toString();
        String cleaned = leaf.replaceAll("[^a-zA-Z0-9._-]", "_");
        return cleaned.isBlank() ? "contract_document.bin" : cleaned;
    }

    public record StoredContractFile(String storageKey, String sanitizedFileName, long sizeBytes, String sha256Hash) {}
}
