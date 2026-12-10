package com.tigtech.persfinance.receipts.infrastructure;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.stream.Stream;

/**
 * Local copies used only when a receipt cannot be stored in R2.
 * The folder holds at most {@code maxFiles} files. Files older than the grace period are removed.
 */
@Slf4j
@Service
public class LocalReceiptFallbackStore {

    private final Path receiptsDir;
    private final int maxFiles;
    private final Duration gracePeriod;

    @Autowired
    public LocalReceiptFallbackStore(
            @Value("${app.upload-dir:uploads}") String uploadDir,
            @Value("${app.receipt-fallback.max-files:3}") int maxFiles,
            @Value("${app.receipt-fallback.grace-hours:24}") long graceHours) throws IOException {
        this(Path.of(uploadDir).toAbsolutePath().resolve("receipts"), maxFiles, Duration.ofHours(graceHours));
    }

    LocalReceiptFallbackStore(Path receiptsDir, int maxFiles, Duration gracePeriod) throws IOException {
        this.receiptsDir = receiptsDir.toAbsolutePath().normalize();
        this.maxFiles = maxFiles < 1 ? 3 : maxFiles;
        this.gracePeriod = gracePeriod == null || gracePeriod.isNegative() || gracePeriod.isZero()
                ? Duration.ofHours(24)
                : gracePeriod;
        Files.createDirectories(this.receiptsDir);
    }

    public Path directory() {
        return receiptsDir;
    }

    public Path write(String fileName, byte[] bytes) throws IOException {
        requireSafeName(fileName);
        if (bytes == null || bytes.length == 0) {
            throw new IOException("Receipt fallback file is empty");
        }
        synchronized (this) {
            Files.createDirectories(receiptsDir);
            purgeExpired();
            enforceFileCap();
            Path target = resolveInside(fileName);
            Files.write(target, bytes);
            log.info("Stored local receipt fallback file: {}", target);
            return target;
        }
    }

    public byte[] read(String fileName) throws IOException {
        requireSafeName(fileName);
        Path target = resolveInside(fileName);
        if (!Files.isRegularFile(target)) {
            return null;
        }
        return Files.readAllBytes(target);
    }

    public void deleteAfterSuccessfulUpload(String fileName) {
        if (fileName == null || fileName.isBlank()) {
            return;
        }
        synchronized (this) {
            try {
                requireSafeName(fileName);
                deleteIfPresent(resolveInside(fileName), "Removed local receipt fallback file after successful R2 upload: {}");
            } catch (IOException | IllegalArgumentException ex) {
                log.warn("Could not remove local receipt fallback file after R2 upload: {}", ex.getMessage());
            }
        }
    }

    @Scheduled(fixedDelay = 3_600_000)
    public void purgeExpiredFallbackFiles() {
        synchronized (this) {
            try {
                purgeExpired();
            } catch (IOException ex) {
                log.warn("Local receipt fallback cleanup failed: {}", ex.getMessage());
            }
        }
    }

    int purgeExpired() throws IOException {
        Instant cutoff = Instant.now().minus(gracePeriod);
        int removed = 0;
        for (Path file : listFiles()) {
            if (Files.getLastModifiedTime(file).toInstant().isBefore(cutoff)) {
                if (deleteIfPresent(file, "Removed local receipt fallback file after the grace period ("
                        + gracePeriod.toHours() + " hours): {}")) {
                    removed++;
                }
            }
        }
        return removed;
    }

    private void enforceFileCap() throws IOException {
        List<Path> files = listFiles();
        while (files.size() >= maxFiles) {
            Path oldest = files.remove(0);
            if (!deleteIfPresent(oldest, "Removed oldest local receipt fallback file because the folder is capped at "
                    + maxFiles + " files: {}")) {
                throw new IOException("Could not remove oldest receipt fallback file: " + oldest);
            }
        }
    }

    private boolean deleteIfPresent(Path file, String message) throws IOException {
        if (!Files.deleteIfExists(file)) {
            return false;
        }
        log.info(message, file);
        return true;
    }

    private List<Path> listFiles() throws IOException {
        if (!Files.isDirectory(receiptsDir)) {
            return List.of();
        }
        try (Stream<Path> stream = Files.list(receiptsDir)) {
            return stream
                    .filter(Files::isRegularFile)
                    .sorted(Comparator.comparing(this::lastModified))
                    .collect(java.util.stream.Collectors.toCollection(ArrayList::new));
        }
    }

    private Instant lastModified(Path path) {
        try {
            return Files.getLastModifiedTime(path).toInstant();
        } catch (IOException ex) {
            return Instant.EPOCH;
        }
    }

    private Path resolveInside(String fileName) throws IOException {
        Path target = receiptsDir.resolve(fileName).normalize();
        if (!target.startsWith(receiptsDir)) {
            throw new IOException("Invalid receipt fallback path");
        }
        return target;
    }

    private static void requireSafeName(String fileName) {
        if (fileName == null || fileName.isBlank()
                || fileName.indexOf('/') >= 0
                || fileName.indexOf('\\') >= 0
                || fileName.contains("..")) {
            throw new IllegalArgumentException("Invalid receipt fallback file name");
        }
    }
}
