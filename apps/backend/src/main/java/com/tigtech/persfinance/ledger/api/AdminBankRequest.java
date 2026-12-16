package com.tigtech.persfinance.ledger.api;

import lombok.Data;

/**
 * An admin adds or edits a bank. When editing, null leaves a field as it is and blank clears
 * the badge, logo, SWIFT or currency.
 */
@Data
public class AdminBankRequest {
    private String fullName;
    private String acronym;
    /** Two-letter country code, e.g. AO. Required for a new bank. */
    private String country;
    /** Three-letter currency code, e.g. AOA. */
    private String defaultCurrency;
    private String swiftBic;
    private String logoUrl;
    private String primaryColor;
    private String secondaryColor;
}
