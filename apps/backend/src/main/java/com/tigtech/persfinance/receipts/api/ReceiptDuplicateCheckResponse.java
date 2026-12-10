package com.tigtech.persfinance.receipts.api;

import lombok.Builder;
import lombok.Data;

import java.util.List;

@Data
@Builder
public class ReceiptDuplicateCheckResponse {
    private boolean duplicateFound;
    private String message;
    private List<ReceiptDuplicateCandidateResponse> candidates;
}
