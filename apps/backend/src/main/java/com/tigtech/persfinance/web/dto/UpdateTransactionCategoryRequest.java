package com.tigtech.persfinance.web.dto;

import lombok.Data;

import java.util.UUID;

@Data
public class UpdateTransactionCategoryRequest {
    private UUID categoryId;
}
