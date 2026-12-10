package com.tigtech.persfinance.receipts.api;


import java.util.UUID;

public interface ReceiptDuplicateService {
    ReceiptDuplicateCheckResponse findPossibleDuplicates(UUID environmentId, ReceiptDuplicateCheckRequest request);
}
