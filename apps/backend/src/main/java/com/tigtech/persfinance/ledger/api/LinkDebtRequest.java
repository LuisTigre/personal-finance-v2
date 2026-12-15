package com.tigtech.persfinance.ledger.api;

import lombok.Data;

import java.util.UUID;

/**
 * Links an expense or income to a debt. Give either an existing debt account
 * ({@code debtAccountId}) or the name of a new one ({@code newDebtName}, with an
 * optional {@code debtTypeId}). The same works for money owed to you: lending is an expense
 * linked to it, being paid back an income.
 */
@Data
public class LinkDebtRequest {
    private UUID debtAccountId;
    private String newDebtName;
    private UUID debtTypeId;
    /** With {@code newDebtName}: the new account is money that person owes you, not a debt. */
    private boolean owedToMe;
}
