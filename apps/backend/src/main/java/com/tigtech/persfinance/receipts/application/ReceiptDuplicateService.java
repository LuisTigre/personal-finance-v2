package com.tigtech.persfinance.receipts.application;
import com.tigtech.persfinance.receipts.api.ReceiptDuplicateCheckResponse;
import com.tigtech.persfinance.receipts.api.ReceiptDuplicateCheckRequest;


import java.util.UUID;

public interface ReceiptDuplicateService {
    ReceiptDuplicateCheckResponse findPossibleDuplicates(UUID environmentId, ReceiptDuplicateCheckRequest request);
}
