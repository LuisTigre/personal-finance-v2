package com.tigtech.persfinance.web.dto;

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
