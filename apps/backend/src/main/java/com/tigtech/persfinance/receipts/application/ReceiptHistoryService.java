package com.tigtech.persfinance.receipts.application;
import com.tigtech.persfinance.receipts.api.ReceiptHistoryItemResponse;

import org.springframework.http.ResponseEntity;

import java.util.List;
import java.util.UUID;

public interface ReceiptHistoryService {
    List<ReceiptHistoryItemResponse> listHistory(UUID environmentId);
    ResponseEntity<byte[]> getReceiptFile(UUID environmentId, Integer receiptId);
    void retryReceipt(UUID environmentId, Integer receiptId);
    void deleteReceipt(UUID environmentId, Integer receiptId);
}
