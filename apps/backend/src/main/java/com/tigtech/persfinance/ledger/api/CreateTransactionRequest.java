package com.tigtech.persfinance.ledger.api;
import com.tigtech.persfinance.ledger.domain.Account;
import com.tigtech.persfinance.ledger.domain.TransactionType;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Data
public class CreateTransactionRequest {

    private UUID accountId; // For INCOME/EXPENSE

    private UUID fromAccountId; // For TRANSFER
    private UUID toAccountId;   // For TRANSFER

    @NotNull(message = "Type is required")
    private TransactionType type;

    @NotNull(message = "Amount is required")
    @DecimalMin(value = "0.01", message = "Amount must be greater than 0")
    private BigDecimal amount;

    private String currency; // Default to Account currency if null

    @NotNull(message = "Date is required")
    private Instant transactionDate;

    private UUID categoryId;

    private String description;

    private String merchant;

    /**
     * Key the mobile app gives each captured payment. When set, at most one transaction per
     * environment carries it, and a repeated request returns that transaction.
     */
    private UUID clientRef;
}
