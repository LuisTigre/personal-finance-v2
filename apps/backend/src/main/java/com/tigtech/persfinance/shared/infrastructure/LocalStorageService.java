package com.tigtech.persfinance.shared.infrastructure;
import com.tigtech.persfinance.receipts.infrastructure.ReceiptObjectKeys;
import com.tigtech.persfinance.receipts.infrastructure.LocalReceiptFallbackStore;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;

/**
 * Simple local filesystem storage implementation.
 * Keeps the same interface so the rest of the app doesn't need changes.
 */
@Service
public class LocalStorageService implements StorageService {

    private final Path baseDir;
    private final LocalReceiptFallbackStore receiptFallback;

    public LocalStorageService(
            @Value("${app.upload-dir:uploads}") String uploadDir,
            LocalReceiptFallbackStore receiptFallback) throws IOException {
        this.baseDir = Path.of(uploadDir).toAbsolutePath();
        this.receiptFallback = receiptFallback;
        if (!Files.exists(baseDir)) {
            Files.createDirectories(baseDir);
        }
    }

    @Override
    public String uploadUserPhoto(MultipartFile file, String userId) throws Exception {
        String safeFileName = System.currentTimeMillis() + "_" + file.getOriginalFilename();
        Path userDir = baseDir.resolve("users").resolve(userId);
        if (!Files.exists(userDir)) Files.createDirectories(userDir);
        Path target = userDir.resolve(safeFileName);
        Files.copy(file.getInputStream(), target, StandardCopyOption.REPLACE_EXISTING);
        return "/uploads/users/" + userId + "/" + safeFileName;
    }

    @Override
    public String storeReceipt(MultipartFile file) throws Exception {
        return storeReceipt(file.getInputStream(), file.getOriginalFilename());
    }

    @Override
    public String storeReceipt(java.io.InputStream inputStream, String originalFilename) throws Exception {
        String fileName = ReceiptObjectKeys.newFileName(originalFilename);
        receiptFallback.write(fileName, inputStream.readAllBytes());
        return "receipts/" + fileName;
    }

    @Override
    public Path resolve(String relativePath) {
        if (relativePath == null) return null;
        return baseDir.resolve(relativePath);
    }

    @Override
    public void delete(String pathOrUrl) throws Exception {
        if (pathOrUrl == null) return;
        if (pathOrUrl.startsWith("http://") || pathOrUrl.startsWith("https://")) return;
        Path p = baseDir.resolve(pathOrUrl.replaceFirst("^/", ""));
        Files.deleteIfExists(p);
    }
}

