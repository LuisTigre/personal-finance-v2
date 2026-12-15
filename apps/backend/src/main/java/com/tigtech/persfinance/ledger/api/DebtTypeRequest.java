package com.tigtech.persfinance.ledger.api;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** Create or rename a debt type. sortOrder is optional: a new type goes last. */
public record DebtTypeRequest(
        @NotBlank(message = "Name is required") @Size(max = 60) String name,
        @Size(max = 16) String emoji,
        Integer sortOrder) {
}
