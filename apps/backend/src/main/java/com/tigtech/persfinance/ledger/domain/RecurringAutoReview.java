package com.tigtech.persfinance.ledger.domain;

/** Whether a payment linked to the item is marked reviewed: never, only when the amount is exact, or always. */
public enum RecurringAutoReview {
    NEVER, EXACT, ALWAYS
}
