package com.tigtech.persfinance.catalog.domain;

public enum CatalogReportStatus {
    OPEN,
    /** An admin fixed it. */
    RESOLVED,
    /** An admin checked it and left the entry as it was. */
    REJECTED
}
