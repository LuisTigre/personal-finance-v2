package com.tigtech.persfinance.service;

import com.tigtech.persfinance.web.dto.ReceiptDuplicateCheckRequest;
import com.tigtech.persfinance.web.dto.ReceiptDuplicateCheckResponse;

import java.util.UUID;

public interface ReceiptDuplicateService {
    ReceiptDuplicateCheckResponse findPossibleDuplicates(UUID environmentId, ReceiptDuplicateCheckRequest request);
}
