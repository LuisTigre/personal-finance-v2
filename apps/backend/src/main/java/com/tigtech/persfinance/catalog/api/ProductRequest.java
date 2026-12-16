package com.tigtech.persfinance.catalog.api;

import lombok.Data;

/** An admin adds or edits a canonical product. When editing, null leaves a field as it is. */
@Data
public class ProductRequest {
    private String fullName;
    private String acronym;
    /** Two-letter code; blank: every country. */
    private String country;
    /** KG, L or UNIT. Required for a new product. */
    private String baseUnit;
    private Boolean essential;
    private String logoUrl;
    private String primaryColor;
}
