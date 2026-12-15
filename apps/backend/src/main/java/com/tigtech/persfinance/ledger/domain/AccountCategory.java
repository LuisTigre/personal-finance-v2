package com.tigtech.persfinance.ledger.domain;

public enum AccountCategory {
    DEPOSITORY,
    CREDIT_CARDS,
    INVESTMENTS,
    LOANS,
    /** Money other people owe you: an asset, the balance is positive. */
    RECEIVABLES
}
