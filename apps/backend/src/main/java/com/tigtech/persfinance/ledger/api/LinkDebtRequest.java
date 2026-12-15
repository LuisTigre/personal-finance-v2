package com.tigtech.persfinance.ledger.api;

import lombok.Data;

import java.util.UUID;

/**
 * Links an expense or income to a debt. Give either an existing debt account
 * ({@code debtAccountId}) or the name of a new one ({@code newDebtName}, with an
 * optional {@code debtTypeId}).
 */
@Data
public class LinkDebtRequest {
    private UUID debtAccountId;
    private String newDebtName;
    private UUID debtTypeId;
}
