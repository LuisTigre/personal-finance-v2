package com.tigtech.persfinance.catalog.api;

import lombok.Builder;
import lombok.Data;

/** A country, saved by an admin or only seen on stores and banks. */
@Data
@Builder
public class CountryResponse {
    private String code;
    private String name;
    private String currency;
    /** False: stores or banks use this code but no admin has added the country yet. */
    private boolean saved;
    private long stores;
    private long banks;
}
