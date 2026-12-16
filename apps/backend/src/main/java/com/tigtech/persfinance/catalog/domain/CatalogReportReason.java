package com.tigtech.persfinance.catalog.domain;

public enum CatalogReportReason {
    /** The logo is wrong, broken or belongs to someone else. */
    WRONG_LOGO,
    /** The name is misspelled or not the brand's name. */
    WRONG_NAME,
    /** The payment was matched to the wrong store altogether. */
    WRONG_MERCHANT
}
