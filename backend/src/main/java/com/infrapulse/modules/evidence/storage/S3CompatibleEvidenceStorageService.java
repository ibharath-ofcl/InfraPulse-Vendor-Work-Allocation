package com.infrapulse.modules.evidence.storage;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.io.IOException;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.nio.file.Paths;
import java.security.MessageDigest;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.HexFormat;
import java.util.UUID;

/**
 * Dependency-free S3-compatible EvidenceStorageService using AWS Signature V4 over HttpClient.
 * Supports AWS S3, MinIO, Cloudflare R2, or custom S3 endpoints when evidence.storage.provider=S3.
 */
@Service
@ConditionalOnProperty(name = "evidence.storage.provider", havingValue = "S3")
public class S3CompatibleEvidenceStorageService implements EvidenceStorageService {

    private static final Logger log = LoggerFactory.getLogger(S3CompatibleEvidenceStorageService.class);
    private static final DateTimeFormatter AMZ_DATE = DateTimeFormatter.ofPattern("yyyyMMdd'T'HHmmss'Z'").withZone(ZoneOffset.UTC);
    private static final DateTimeFormatter DATE_STAMP = DateTimeFormatter.ofPattern("yyyyMMdd").withZone(ZoneOffset.UTC);

    private final URI baseEndpointUri;
    private final String bucket;
    private final String region;
    private final String accessKey;
    private final String secretKey;
    private final HttpClient httpClient;

    public S3CompatibleEvidenceStorageService(
        @Value("${evidence.storage.s3.endpoint:}") String endpoint,
        @Value("${evidence.storage.s3.bucket:infrapulse-media}") String bucket,
        @Value("${evidence.storage.s3.region:ap-south-1}") String region,
        @Value("${evidence.storage.s3.access-key:}") String accessKey,
        @Value("${evidence.storage.s3.secret-key:}") String secretKey
    ) {
        if (bucket == null || bucket.isBlank() || accessKey == null || accessKey.isBlank() || secretKey == null || secretKey.isBlank()) {
            throw new IllegalStateException("S3 storage provider requires bucket, access-key, and secret-key configuration.");
        }
        String effectiveEndpoint = (endpoint == null || endpoint.isBlank())
            ? "https://s3." + region + ".amazonaws.com"
            : endpoint.replaceAll("/+$", "");
        this.baseEndpointUri = URI.create(effectiveEndpoint);
        this.bucket = bucket.trim();
        this.region = region != null && !region.isBlank() ? region.trim() : "ap-south-1";
        this.accessKey = accessKey.trim();
        this.secretKey = secretKey.trim();
        this.httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(10))
            .build();
        log.info("Initialized S3CompatibleEvidenceStorageService for bucket={} endpoint={}", this.bucket, effectiveEndpoint);
    }

    @Override
    public StoredFileResult store(MultipartFile file, String assignmentId) throws IOException {
        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("Failed to store empty file.");
        }
        byte[] bytes = file.getBytes();
        String rawFilename = file.getOriginalFilename();
        String ext = getSafeExtension(rawFilename, file.getContentType());
        LocalDate now = LocalDate.now(ZoneOffset.UTC);
        String key = String.format("evidence/%d/%02d/%s/%s%s",
            now.getYear(), now.getMonthValue(), sanitizeDirName(assignmentId), UUID.randomUUID(), ext);
        String sha256 = sha256Hex(bytes);
        String contentType = file.getContentType() != null ? file.getContentType() : "application/octet-stream";

        putObject(key, bytes, contentType, sha256);

        return new StoredFileResult(
            key,
            sha256,
            bytes.length,
            contentType,
            rawFilename != null ? Paths.get(rawFilename).getFileName().toString() : UUID.randomUUID() + ext
        );
    }

    @Override
    public String storePreview(byte[] previewData, String assignmentId, String originalKey, String format) throws IOException {
        LocalDate now = LocalDate.now(ZoneOffset.UTC);
        String key = String.format("evidence/%d/%02d/%s/previews/%s_preview.%s",
            now.getYear(), now.getMonthValue(), sanitizeDirName(assignmentId), UUID.randomUUID(), format);
        String sha256 = sha256Hex(previewData);
        putObject(key, previewData, "image/" + format.toLowerCase(), sha256);
        return key;
    }

    @Override
    public Resource retrieve(String storageKey) throws IOException {
        byte[] bytes = getObjectBytes(storageKey);
        return new ByteArrayResource(bytes);
    }

    @Override
    public boolean delete(String storageKey) {
        try {
            HttpRequest request = buildSignedRequest("DELETE", storageKey, new byte[0], "application/octet-stream", sha256Hex(new byte[0]));
            HttpResponse<Void> response = httpClient.send(request, HttpResponse.BodyHandlers.discarding());
            return response.statusCode() >= 200 && response.statusCode() < 300;
        } catch (Exception e) {
            log.warn("Failed deleting S3 object key={}: {}", storageKey, e.getMessage());
            return false;
        }
    }

    @Override
    public String calculateChecksum(String storageKey) throws IOException {
        return sha256Hex(getObjectBytes(storageKey));
    }

    @Override
    public boolean verifyIntegrity(String storageKey, String expectedChecksum) {
        if (expectedChecksum == null || expectedChecksum.isBlank()) {
            return false;
        }
        try {
            return calculateChecksum(storageKey).equalsIgnoreCase(expectedChecksum.trim());
        } catch (Exception e) {
            log.error("S3 integrity verification failed for key={}: {}", storageKey, e.getMessage());
            return false;
        }
    }

    private void putObject(String key, byte[] payload, String contentType, String payloadSha256) throws IOException {
        try {
            HttpRequest request = buildSignedRequest("PUT", key, payload, contentType, payloadSha256);
            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() < 200 || response.statusCode() >= 300) {
                throw new IOException("S3 PUT rejected status=" + response.statusCode() + " body=" + response.body());
            }
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IOException("Interrupted while uploading object to S3 storage", e);
        }
    }

    private byte[] getObjectBytes(String key) throws IOException {
        try {
            HttpRequest request = buildSignedRequest("GET", key, new byte[0], "application/octet-stream", sha256Hex(new byte[0]));
            HttpResponse<byte[]> response = httpClient.send(request, HttpResponse.BodyHandlers.ofByteArray());
            if (response.statusCode() < 200 || response.statusCode() >= 300) {
                throw new IOException("S3 GET failed status=" + response.statusCode() + " for key=" + key);
            }
            return response.body();
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IOException("Interrupted while retrieving object from S3 storage", e);
        }
    }

    HttpRequest buildSignedRequest(String method, String key, byte[] payload, String contentType, String payloadSha256) {
        String cleanKey = validateStorageKey(key);
        String encodedPath = "/" + encodeSegment(bucket) + "/" + encodePath(cleanKey);
        URI targetUri = URI.create(baseEndpointUri.toString() + encodedPath);
        String host = baseEndpointUri.getPort() > 0
            ? baseEndpointUri.getHost() + ":" + baseEndpointUri.getPort()
            : baseEndpointUri.getHost();

        Instant now = Instant.now();
        String amzDate = AMZ_DATE.format(now);
        String dateStamp = DATE_STAMP.format(now);
        String canonicalHeaders = "host:" + host + "\nx-amz-content-sha256:" + payloadSha256 + "\nx-amz-date:" + amzDate + "\n";
        String signedHeaders = "host;x-amz-content-sha256;x-amz-date";
        String canonicalRequest = method + "\n" + encodedPath + "\n\n" + canonicalHeaders + "\n" + signedHeaders + "\n" + payloadSha256;

        String credentialScope = dateStamp + "/" + region + "/s3/aws4_request";
        String stringToSign = "AWS4-HMAC-SHA256\n" + amzDate + "\n" + credentialScope + "\n" + sha256Hex(canonicalRequest.getBytes(StandardCharsets.UTF_8));
        byte[] signingKey = getSignatureKey(secretKey, dateStamp, region, "s3");
        String signature = HexFormat.of().formatHex(hmacSha256(signingKey, stringToSign));
        String authorization = "AWS4-HMAC-SHA256 Credential=" + accessKey + "/" + credentialScope
            + ", SignedHeaders=" + signedHeaders + ", Signature=" + signature;

        HttpRequest.Builder builder = HttpRequest.newBuilder(targetUri)
            .timeout(Duration.ofSeconds(30))
            .header("Host", host)
            .header("x-amz-date", amzDate)
            .header("x-amz-content-sha256", payloadSha256)
            .header("Authorization", authorization);

        if ("PUT".equals(method)) {
            builder.header("Content-Type", contentType)
                .PUT(HttpRequest.BodyPublishers.ofByteArray(payload));
        } else if ("DELETE".equals(method)) {
            builder.DELETE();
        } else {
            builder.GET();
        }
        return builder.build();
    }

    private String validateStorageKey(String key) {
        if (key == null || key.isBlank() || key.contains("..") || key.startsWith("/")) {
            throw new SecurityException("Invalid S3 storage key: " + key);
        }
        return key;
    }

    private String sanitizeDirName(String name) {
        if (name == null || name.isBlank()) return "common";
        return name.replaceAll("[^a-zA-Z0-9_-]", "_");
    }

    private String getSafeExtension(String originalFilename, String contentType) {
        if (originalFilename != null && originalFilename.contains(".")) {
            String ext = originalFilename.substring(originalFilename.lastIndexOf(".")).toLowerCase();
            if (ext.equals(".jpg") || ext.equals(".jpeg") || ext.equals(".png") || ext.equals(".webp")) {
                return ext;
            }
        }
        if ("image/png".equalsIgnoreCase(contentType)) return ".png";
        if ("image/webp".equalsIgnoreCase(contentType)) return ".webp";
        return ".jpg";
    }

    private String encodePath(String key) {
        String[] parts = key.split("/");
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < parts.length; i++) {
            if (i > 0) sb.append("/");
            sb.append(encodeSegment(parts[i]));
        }
        return sb.toString();
    }

    private String encodeSegment(String s) {
        return URLEncoder.encode(s, StandardCharsets.UTF_8).replace("+", "%20");
    }

    private static byte[] getSignatureKey(String key, String dateStamp, String regionName, String serviceName) {
        byte[] kSecret = ("AWS4" + key).getBytes(StandardCharsets.UTF_8);
        byte[] kDate = hmacSha256(kSecret, dateStamp);
        byte[] kRegion = hmacSha256(kDate, regionName);
        byte[] kService = hmacSha256(kRegion, serviceName);
        return hmacSha256(kService, "aws4_request");
    }

    private static byte[] hmacSha256(byte[] key, String data) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(key, "HmacSHA256"));
            return mac.doFinal(data.getBytes(StandardCharsets.UTF_8));
        } catch (Exception e) {
            throw new IllegalStateException("HMAC-SHA256 unavailable", e);
        }
    }

    private static String sha256Hex(byte[] data) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(data));
        } catch (Exception e) {
            throw new IllegalStateException("SHA-256 unavailable", e);
        }
    }
}
