package com.tigtech.persfinance.receipts.infrastructure;

import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.Path;
import java.util.UUID;

public interface ReceiptObjectStorage {

    String store(UUID environmentId, MultipartFile file) throws IOException;

    ReceiptBytes open(UUID environmentId, String fileName);

    Path materialize(String objectKey) throws IOException;

    void release(Path path);
}
