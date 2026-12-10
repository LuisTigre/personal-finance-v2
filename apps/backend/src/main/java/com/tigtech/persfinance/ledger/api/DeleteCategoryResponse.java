package com.tigtech.persfinance.ledger.api;

import lombok.Builder;
import lombok.Data;

import java.util.UUID;

@Data
@Builder
public class DeleteCategoryResponse {

    private UUID categoryId;

    private String outcome;

    private boolean active;

    private String message;
}