package com.tigtech.persfinance.ledger.domain;

/** How a payment's amount is expected to match: the same amount, within amount_min..amount_max, or any. */
public enum RecurringAmountMode {
    EXACT, RANGE, ANY
}
