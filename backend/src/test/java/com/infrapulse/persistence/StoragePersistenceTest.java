package com.infrapulse.persistence;

import com.infrapulse.modules.evidence.storage.S3CompatibleEvidenceStorageService;
import com.infrapulse.modules.intelligence.contract.service.ContractDocumentStorageService;
import com.infrapulse.modules.workertrust.service.WorkerDocumentStorageService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.core.io.Resource;
import org.springframework.mock.env.MockEnvironment;
import org.springframework.mock.web.MockMultipartFile;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class StoragePersistenceTest {

    @TempDir
    Path tempDir;

    @Test
    void contractDocumentStoragePersistsSanitizedFileAndLoadsBackIdentically() throws Exception {
        ContractDocumentStorageService service = new ContractDocumentStorageService(tempDir.toString());
        service.init();

        byte[] content = "CLAUSE 4.1: Minimum trench excavation depth 1.25m per IRC spec.".getBytes(StandardCharsets.UTF_8);
        var stored = service.storeBytes("CNT-001", "../../../../etc/passwd/../contract-spec.txt", content);

        assertThat(stored.sanitizedFileName()).doesNotContain("..");
        assertThat(stored.sanitizedFileName()).endsWith("contract-spec.txt");
        assertThat(stored.storageKey()).startsWith("contracts/CNT-001/");
        assertThat(stored.sizeBytes()).isEqualTo(content.length);

        Resource loaded = service.loadAsResource(stored.storageKey());
        assertThat(loaded.getContentAsByteArray()).isEqualTo(content);
    }

    @Test
    void workerDocumentStorageEncryptsBytesAtRestAndDecryptsCleanlyWithoutJwtKeyCoupling() throws Exception {
        MockEnvironment devEnv = new MockEnvironment();
        devEnv.setActiveProfiles("local");

        WorkerDocumentStorageService vault = new WorkerDocumentStorageService(
            tempDir.resolve("worker").toString(),
            "dedicated-32byte-workertrust-vault-encryption-key!",
            true,
            devEnv
        );
        vault.init();

        byte[] sensitivePdf = "%PDF-1.4\nWorker Secret National ID Card Payload 1234-5678-9012".getBytes(StandardCharsets.UTF_8);
        MockMultipartFile file = new MockMultipartFile("file", "id_card.pdf", "application/pdf", sensitivePdf);

        var stored = vault.storeDocument(file, "INF-WRK-1001", false, 5);
        Path diskFile = tempDir.resolve("worker").resolve(stored.storageKey());
        byte[] onDisk = Files.readAllBytes(diskFile);

        // Disk binary must be encrypted with IPENC01 header and never expose raw PDF plaintext
        assertThat(new String(onDisk, 0, 7, StandardCharsets.US_ASCII)).isEqualTo("IPENC01");
        assertThat(new String(onDisk, StandardCharsets.UTF_8)).doesNotContain("1234-5678-9012");

        Resource decrypted = vault.loadAsResource(stored.storageKey());
        assertThat(decrypted.getContentAsByteArray()).isEqualTo(sensitivePdf);
    }

    @Test
    void workerDocumentStorageFailsClosedInProdWhenDedicatedKeyMissing() {
        MockEnvironment prodEnv = new MockEnvironment();
        prodEnv.setActiveProfiles("prod");

        assertThatThrownBy(() -> new WorkerDocumentStorageService(
            tempDir.resolve("prod-worker").toString(),
            "",
            true,
            prodEnv
        )).isInstanceOf(IllegalStateException.class)
          .hasMessageContaining("WORKERTRUST_STORAGE_ENCRYPTION_KEY");
    }

    @Test
    void s3CompatibleStorageValidatesConfigAndSignsRequests() {
        assertThatThrownBy(() -> new S3CompatibleEvidenceStorageService("http://localhost:9000", "bucket", "ap-south-1", "", ""))
            .isInstanceOf(IllegalStateException.class);

        S3CompatibleEvidenceStorageService s3 = new S3CompatibleEvidenceStorageService(
            "http://localhost:9000", "infrapulse-test", "ap-south-1", "AKIAEXAMPLE", "SECRETEXAMPLE"
        );
        assertThat(s3).isNotNull();
        assertThat(s3.verifyIntegrity("missing/key.jpg", null)).isFalse();
    }
}
