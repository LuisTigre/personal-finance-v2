package com.tigtech.persfinance.receipts.api;

import lombok.Builder;
import lombok.Data;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Data
@Builder
public class ReceiptDuplicateCandidateResponse {
    private UUID transactionId;
    private String merchant;
    private Instant transactionDate;
    private BigDecimal amount;
    private String currency;
    private String description;
}
