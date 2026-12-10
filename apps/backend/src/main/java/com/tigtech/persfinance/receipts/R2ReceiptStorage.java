package com.tigtech.persfinance.receipts;
import com.tigtech.persfinance.receipts.api.ReceiptBytes;
import com.tigtech.persfinance.receipts.api.ReceiptObjectStorage;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.DisposableBean;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import software.amazon.awssdk.auth.credentials.AwsBasicCredentials;
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider;
import software.amazon.awssdk.core.checksums.RequestChecksumCalculation;
import software.amazon.awssdk.core.checksums.ResponseChecksumValidation;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.S3Configuration;
import software.amazon.awssdk.services.s3.model.GetObjectRequest;
import software.amazon.awssdk.services.s3.model.NoSuchKeyException;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;
import software.amazon.awssdk.services.s3.model.S3Exception;

import java.io.IOException;
import java.net.URI;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Stores receipt files in a private Cloudflare R2 bucket.
 * A local file is written only when the R2 upload fails, and that copy is deleted once a later upload succeeds.
 */
@Slf4j
@Service
public class R2ReceiptStorage implements ReceiptObjectStorage, DisposableBean {

    private final String bucket;
    private final S3Client client;
    private final LocalReceiptFallbackStore fallback;
    private final Set<Path> temporaryPaths = ConcurrentHashMap.newKeySet();

    public R2ReceiptStorage(
            @Value("${r2.endpoint:}") String endpoint,
            @Value("${r2.region:auto}") String region,
            @Value("${r2.bucket:persfinance-receipts}") String bucket,
            @Value("${r2.access-key-id:}") String accessKeyId,
            @Value("${r2.secret-access-key:}") String secretAccessKey,
            LocalReceiptFallbackStore fallback) {
        this.bucket = bucket;
        this.fallback = fallback;
        if (endpoint == null || endpoint.isBlank()
                || accessKeyId == null || accessKeyId.isBlank()
                || secretAccessKey == null || secretAccessKey.isBlank()) {
            this.client = null;
            log.warn("R2 receipt storage is not configured. Receipt files will use the local fallback folder.");
            return;
        }
        this.client = S3Client.builder()
                .endpointOverride(URI.create(endpoint))
                .region(Region.of(region == null || region.isBlank() ? "auto" : region))
                .credentialsProvider(StaticCredentialsProvider.create(
                        AwsBasicCredentials.create(accessKeyId, secretAccessKey)))
                .serviceConfiguration(S3Configuration.builder()
                        .pathStyleAccessEnabled(true)
                        .chunkedEncodingEnabled(false)
                        .build())
                .requestChecksumCalculation(RequestChecksumCalculation.WHEN_REQUIRED)
                .responseChecksumValidation(ResponseChecksumValidation.WHEN_REQUIRED)
                .build();
        log.info("Receipt storage is Cloudflare R2 bucket {}", bucket);
    }

    @Override
    public String store(UUID environmentId, MultipartFile file) throws IOException {
        byte[] bytes = file.getBytes();
        if (bytes.length == 0) {
            throw new IOException("Receipt file is empty");
        }
        String fileName = ReceiptObjectKeys.newFileName(file.getOriginalFilename());
        String objectKey = ReceiptObjectKeys.objectKey(environmentId, fileName);
        String contentType = contentType(file.getContentType(), fileName);
        String localName = ReceiptObjectKeys.localFallbackName(environmentId, fileName);

        if (client != null) {
            try {
                client.putObject(PutObjectRequest.builder()
                                .bucket(bucket)
                                .key(objectKey)
                                .contentType(contentType)
                                .contentLength((long) bytes.length)
                                .build(),
                        RequestBody.fromBytes(bytes));
                fallback.deleteAfterSuccessfulUpload(localName);
                log.info("Stored receipt in R2: {}", objectKey);
                return objectKey;
            } catch (RuntimeException ex) {
                log.warn("R2 upload failed for {}. Storing a local fallback copy. {}", objectKey, ex.getMessage());
            }
        }

        fallback.write(localName, bytes);
        return objectKey;
    }

    @Override
    public ReceiptBytes open(UUID environmentId, String fileName) {
        String safeName = ReceiptObjectKeys.requireFileName(fileName);
        String objectKey = ReceiptObjectKeys.objectKey(environmentId, safeName);
        if (client != null) {
            try {
                var response = client.getObjectAsBytes(GetObjectRequest.builder()
                        .bucket(bucket)
                        .key(objectKey)
                        .build());
                String type = response.response().contentType();
                if (type == null || type.isBlank()) {
                    type = ReceiptObjectKeys.contentTypeFor(safeName);
                }
                return new ReceiptBytes(objectKey, safeName, type, response.asByteArray());
            } catch (NoSuchKeyException ex) {
                log.info("Receipt {} is not in R2. Checking the local fallback.", objectKey);
            } catch (S3Exception ex) {
                if (ex.statusCode() != 404) {
                    throw ex;
                }
            }
        }

        try {
            byte[] local = fallback.read(ReceiptObjectKeys.localFallbackName(environmentId, safeName));
            if (local == null) {
                local = fallback.read(safeName);
            }
            if (local == null) {
                throw new ReceiptNotFoundException("Receipt file not found");
            }
            return new ReceiptBytes(objectKey, safeName, ReceiptObjectKeys.contentTypeFor(safeName), local);
        } catch (IOException ex) {
            throw new IllegalStateException("Could not read the local receipt fallback", ex);
        }
    }

    @Override
    public Path materialize(String objectKey) throws IOException {
        String fileName = ReceiptObjectKeys.fileNameFromKey(objectKey);
        UUID environmentId = environmentIdFromKey(objectKey);
        if (environmentId != null) {
            byte[] local = fallback.read(ReceiptObjectKeys.localFallbackName(environmentId, fileName));
            if (local != null) {
                return fallback.directory().resolve(ReceiptObjectKeys.localFallbackName(environmentId, fileName));
            }
        }
        byte[] legacy = fallback.read(fileName);
        if (legacy != null) {
            return fallback.directory().resolve(fileName);
        }
        if (client == null || environmentId == null) {
            throw new IOException("Receipt file is not available");
        }
        ReceiptBytes stored = open(environmentId, fileName);
        String suffix = fileName.contains(".") ? fileName.substring(fileName.lastIndexOf('.')) : ".bin";
        Path temp = Files.createTempFile("receipt-", suffix);
        Files.write(temp, stored.bytes());
        temporaryPaths.add(temp.toAbsolutePath());
        return temp;
    }

    @Override
    public void release(Path path) {
        if (path == null) {
            return;
        }
        Path absolute = path.toAbsolutePath();
        if (!temporaryPaths.remove(absolute)) {
            return;
        }
        try {
            Files.deleteIfExists(absolute);
        } catch (IOException ex) {
            log.warn("Could not remove temporary receipt file {}: {}", absolute, ex.getMessage());
        }
    }

    @Override
    public void destroy() {
        if (client != null) {
            client.close();
        }
    }

    private static UUID environmentIdFromKey(String objectKey) {
        String prefix = "receipts/";
        if (objectKey == null || !objectKey.startsWith(prefix)) {
            return null;
        }
        String rest = objectKey.substring(prefix.length());
        int slash = rest.indexOf('/');
        if (slash <= 0) {
            return null;
        }
        try {
            return UUID.fromString(rest.substring(0, slash));
        } catch (IllegalArgumentException ex) {
            return null;
        }
    }

    private static String contentType(String raw, String fileName) {
        if (raw != null && !raw.isBlank() && !"application/octet-stream".equalsIgnoreCase(raw)) {
            return raw.toLowerCase(Locale.ROOT);
        }
        return ReceiptObjectKeys.contentTypeFor(fileName);
    }
}
