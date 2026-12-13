package com.tigtech.persfinance.ledger.api;

import lombok.Data;

import java.util.UUID;

@Data
public class UpdateTransactionAccountRequest {
    private UUID accountId;
}
