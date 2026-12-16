package com.tigtech.persfinance.catalog.api;

import lombok.Data;

import java.util.List;

/** A store an admin adds ahead of payments. It starts verified. */
@Data
public class CreateStoreRequest {
    private String fullName;
    /** Badge, at most 5 letters. Empty: built from the name. */
    private String acronym;
    /** Two-letter country code, e.g. PT. Empty: every country. */
    private String country;
    private String logoUrl;
    private String primaryColor;
    private String secondaryColor;
    /** Bank text that goes to this store, e.g. "PINGO DOCE". Rules take the store's country. */
    private List<String> patterns;
}
