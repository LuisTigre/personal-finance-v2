package com.tigtech.persfinance.catalog.api;

import lombok.Data;

/** An admin adds or edits a country. Name and currency are suggested from the code when empty. */
@Data
public class CountryRequest {
    private String code;
    private String name;
    private String currency;
}
