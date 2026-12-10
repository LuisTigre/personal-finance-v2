package com.tigtech.persfinance.receipts.api;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ConfirmReceiptDiscount {
    @NotEmpty
    private String name;

    /** Optional when confirming onto an existing transaction. */
    private UUID categoryId;

    /** Positive amount taken off the receipt. */
    @NotNull
    @DecimalMin(value = "0.01", message = "Discount amount must be greater than zero")
    private BigDecimal amount;
}
