package com.tigtech.persfinance.ledger.domain;

public enum AccountType {
    CHECKING,
    SAVINGS,
    CREDIT_CARD,
    INVESTMENT,
    /** Money owed to a person or a loan: the balance is negative, payments are transfers into it. */
    LOAN,
    /** Money a person owes you: lending is a transfer into it, being paid back a transfer out. */
    RECEIVABLE
}
