package com.tigtech.persfinance.receipts.api;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ConfirmReceiptRequest {
    
    @NotNull
    private UUID accountId;
    
    @NotNull
    private Instant transactionDate;
    
    private String merchant;
    private String description;
    
    @NotNull
    @DecimalMin(value = "0.01", message = "Total amount must be positive")
    private BigDecimal totalAmount;
    
    @Builder.Default
    private String currency = "PLN";

    private String receiptObjectKey;

    /** When set, the receipt items replace this transaction instead of creating a new one. */
    private UUID existingTransactionId;

    /**
     * Key the mobile app gave the payment. Without existingTransactionId, the transaction with
     * this key is itemized, or a new itemized transaction is created carrying it.
     */
    private UUID clientRef;
    
    @NotEmpty(message = "At least one item is required")
    @Valid
    private List<ConfirmReceiptItem> items;

    /** Discounts as a positive magnitude. They are not product lines. */
    @Valid
    @Builder.Default
    private List<ConfirmReceiptDiscount> discounts = new ArrayList<>();
}
