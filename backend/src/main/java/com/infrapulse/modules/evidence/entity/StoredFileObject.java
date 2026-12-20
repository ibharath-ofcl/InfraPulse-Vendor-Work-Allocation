package com.infrapulse.modules.evidence.entity;

import com.infrapulse.modules.evidence.model.StorageProvider;
import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "stored_file_objects")
public class StoredFileObject {

    @Id
    @Column(name = "id", length = 36, nullable = false)
    private String id;

    @Column(name = "file_code", length = 64, nullable = false, unique = true)
    private String fileCode;

    @Column(name = "original_filename", length = 255, nullable = false)
    private String originalFilename;

    @Enumerated(EnumType.STRING)
    @Column(name = "storage_provider", length = 32, nullable = false)
    private StorageProvider storageProvider = StorageProvider.LOCAL;

    @Column(name = "storage_key", length = 512, nullable = false, unique = true)
    private String storageKey;

    @Column(name = "mime_type", length = 120, nullable = false)
    private String mimeType = "application/octet-stream";

    @Column(name = "file_size_bytes", nullable = false)
    private long fileSizeBytes;

    @Column(name = "sha256_checksum", length = 64, nullable = false)
    private String sha256Checksum;

    @Column(name = "related_module", length = 64, nullable = false)
    private String relatedModule;

    @Column(name = "related_entity_id", length = 64)
    private String relatedEntityId;

    @Column(name = "project_id", length = 36)
    private String projectId;

    @Column(name = "uploaded_by_user_id", length = 36)
    private String uploadedByUserId;

    @Column(name = "access_classification", length = 32, nullable = false)
    private String accessClassification = "INTERNAL_RESTRICTED";

    @Column(name = "encrypted_at_rest", nullable = false)
    private boolean encryptedAtRest = false;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public StoredFileObject() {
        this.id = UUID.randomUUID().toString();
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getFileCode() { return fileCode; }
    public void setFileCode(String fileCode) { this.fileCode = fileCode; }

    public String getOriginalFilename() { return originalFilename; }
    public void setOriginalFilename(String originalFilename) { this.originalFilename = originalFilename; }

    public StorageProvider getStorageProvider() { return storageProvider; }
    public void setStorageProvider(StorageProvider storageProvider) { this.storageProvider = storageProvider; }

    public String getStorageKey() { return storageKey; }
    public void setStorageKey(String storageKey) { this.storageKey = storageKey; }

    public String getMimeType() { return mimeType; }
    public void setMimeType(String mimeType) { this.mimeType = mimeType; }

    public long getFileSizeBytes() { return fileSizeBytes; }
    public void setFileSizeBytes(long fileSizeBytes) { this.fileSizeBytes = fileSizeBytes; }

    public String getSha256Checksum() { return sha256Checksum; }
    public void setSha256Checksum(String sha256Checksum) { this.sha256Checksum = sha256Checksum; }

    public String getRelatedModule() { return relatedModule; }
    public void setRelatedModule(String relatedModule) { this.relatedModule = relatedModule; }

    public String getRelatedEntityId() { return relatedEntityId; }
    public void setRelatedEntityId(String relatedEntityId) { this.relatedEntityId = relatedEntityId; }

    public String getProjectId() { return projectId; }
    public void setProjectId(String projectId) { this.projectId = projectId; }

    public String getUploadedByUserId() { return uploadedByUserId; }
    public void setUploadedByUserId(String uploadedByUserId) { this.uploadedByUserId = uploadedByUserId; }

    public String getAccessClassification() { return accessClassification; }
    public void setAccessClassification(String accessClassification) { this.accessClassification = accessClassification; }

    public boolean isEncryptedAtRest() { return encryptedAtRest; }
    public void setEncryptedAtRest(boolean encryptedAtRest) { this.encryptedAtRest = encryptedAtRest; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
