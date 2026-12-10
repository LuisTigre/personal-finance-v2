package com.tigtech.persfinance.ledger.api;

import lombok.Builder;
import lombok.Data;

import java.math.BigDecimal;
import java.util.Set;
import java.util.UUID;

@Data
@Builder
public class TransactionItemDto {
    private UUID id;
    private String name;
    private String merchant;
    private UUID categoryId;
    private String categoryName;
    private String categoryEmoji;
    private BigDecimal amount;
    private BigDecimal quantity;
    private BigDecimal unitPrice;
    private String note;
    private Set<String> tagIds;
}
