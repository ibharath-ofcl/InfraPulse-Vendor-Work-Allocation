package com.infrapulse.modules.evidence.storage;

import com.infrapulse.modules.evidence.entity.StoredFileObject;
import com.infrapulse.modules.evidence.model.StorageProvider;
import com.infrapulse.modules.evidence.repository.StoredFileObjectRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Year;

@Service
public class FileRegistryService {

    private final StoredFileObjectRepository storedFileObjectRepository;

    public FileRegistryService(StoredFileObjectRepository storedFileObjectRepository) {
        this.storedFileObjectRepository = storedFileObjectRepository;
    }

    @Transactional
    public StoredFileObject registerFile(
        String originalFilename,
        StorageProvider provider,
        String storageKey,
        String mimeType,
        long sizeBytes,
        String sha256,
        String module,
        String entityId,
        String projectId,
        String uploadedByUserId,
        String accessClassification,
        boolean encryptedAtRest
    ) {
        return storedFileObjectRepository.findByStorageKey(storageKey).orElseGet(() -> {
            long seq = storedFileObjectRepository.getNextFileObjectSequence();
            StoredFileObject obj = new StoredFileObject();
            obj.setFileCode(String.format("FILE-%d-%06d", Year.now().getValue(), seq));
            obj.setOriginalFilename(originalFilename != null ? originalFilename : "object.bin");
            obj.setStorageProvider(provider != null ? provider : StorageProvider.LOCAL);
            obj.setStorageKey(storageKey);
            obj.setMimeType(mimeType != null && !mimeType.isBlank() ? mimeType : "application/octet-stream");
            obj.setFileSizeBytes(Math.max(0L, sizeBytes));
            obj.setSha256Checksum(sha256);
            obj.setRelatedModule(module);
            obj.setRelatedEntityId(entityId);
            obj.setProjectId(projectId);
            obj.setUploadedByUserId(uploadedByUserId);
            obj.setAccessClassification(accessClassification != null ? accessClassification : "INTERNAL_RESTRICTED");
            obj.setEncryptedAtRest(encryptedAtRest);
            return storedFileObjectRepository.save(obj);
        });
    }
}
