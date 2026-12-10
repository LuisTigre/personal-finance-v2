package com.tigtech.persfinance.ledger.api;

import lombok.Data;

import java.util.UUID;

@Data
public class UpdateTransactionCategoryRequest {
    private UUID categoryId;
}
