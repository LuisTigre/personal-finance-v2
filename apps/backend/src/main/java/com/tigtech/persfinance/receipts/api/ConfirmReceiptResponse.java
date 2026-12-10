package com.tigtech.persfinance.receipts.api;

import lombok.Builder;
import lombok.Data;

import java.util.UUID;

@Data
@Builder
public class ConfirmReceiptResponse {
    private UUID transactionId;
    private String receiptObjectKey;
}
