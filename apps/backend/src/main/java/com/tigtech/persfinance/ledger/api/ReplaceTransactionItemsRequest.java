package com.tigtech.persfinance.ledger.api;

import lombok.Data;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

@Data
public class ReplaceTransactionItemsRequest {
    private List<ItemRequest> items;

    @Data
    public static class ItemRequest {
        private String name;
        private UUID categoryId;
        private BigDecimal amount;
        private BigDecimal quantity;
        private BigDecimal unitPrice;
        private String note;
    }
}
