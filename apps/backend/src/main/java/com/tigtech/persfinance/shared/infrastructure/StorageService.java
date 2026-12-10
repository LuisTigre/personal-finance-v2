package com.tigtech.persfinance.shared.infrastructure;

import org.springframework.web.multipart.MultipartFile;

public interface StorageService {
    /**
     * Uploads a file and returns a public URL where it can be accessed.
     */
    String uploadUserPhoto(MultipartFile file, String userId) throws Exception;

    /**
     * Resolves a relative path to a full filesystem path.
     */
    java.nio.file.Path resolve(String relativePath);

    /**
     * Delete a stored file by its path or URL.
     */
    void delete(String pathOrUrl) throws Exception;
}

