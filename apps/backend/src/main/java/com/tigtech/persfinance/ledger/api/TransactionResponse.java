package com.tigtech.persfinance.ledger.api;
import com.tigtech.persfinance.ledger.domain.TransactionType;
import com.tigtech.persfinance.ledger.domain.TransactionStatus;

import lombok.Builder;
import lombok.Data;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Set;
import java.util.UUID;

@Data
@Builder
public class TransactionResponse {
    private UUID id;
    private UUID parentId;
    private TransactionType type;
    private TransactionStatus status;
    private BigDecimal amount;
    private String currency;
    private Instant transactionDate;
    private UUID categoryId;
    private String categoryName;
    private String categoryEmoji;
    private String description;
    private String merchant;
    private String receiptObjectKey;
    private UUID clientRef;
    @com.fasterxml.jackson.annotation.JsonProperty("isReviewed")
    private boolean isReviewed;
    private Set<String> tagIds;
    private boolean isItemized;
    private int itemCount;
    
    private UUID accountId;
    private String accountName;
    private String accountProvider;
    
    private UUID fromAccountId;
    private String fromAccountName;
    private String fromAccountProvider;
    
    private UUID toAccountId;
    private String toAccountName;
    private String toAccountProvider;

    private String authorName;
    private String updatedByName;
}
