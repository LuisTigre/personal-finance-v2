package com.tigtech.persfinance.ledger.api;

import lombok.Data;

import java.util.List;

@Data
public class UpdateTransactionTagsRequest {
    private List<String> tagIds;
}
