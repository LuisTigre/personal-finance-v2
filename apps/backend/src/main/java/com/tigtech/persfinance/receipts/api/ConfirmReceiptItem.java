package com.tigtech.persfinance.receipts.api;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.validation.constraints.AssertTrue;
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
public class ConfirmReceiptItem {
    @NotEmpty
    private String name;

    /** Optional when confirming onto an existing transaction. */
    private UUID categoryId;

    /** item (default), tax, or discount. */
    private String lineType;
    
    @NotNull
    private BigDecimal amount;

    private BigDecimal quantity;

    private BigDecimal unitPrice;

    @JsonIgnore
    @AssertTrue(message = "Products and deposits must be greater than zero. A discount line must be negative.")
    public boolean isAmountValidForLineType() {
        if (amount == null) {
            return true;
        }
        if (lineType != null && lineType.trim().equalsIgnoreCase("discount")) {
            return amount.signum() < 0;
        }
        return amount.compareTo(new BigDecimal("0.01")) >= 0;
    }
}
