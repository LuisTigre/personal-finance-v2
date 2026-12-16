package com.tigtech.persfinance.catalog.api;

import lombok.Data;

/** Admin edit of a store. Null leaves a field as it is; blank clears badge, logo or country. */
@Data
public class UpdateStoreRequest {
    private String fullName;
    private String acronym;
    private String logoUrl;
    private String primaryColor;
    private String secondaryColor;
    /** Two-letter country code, e.g. PL. */
    private String country;
}
