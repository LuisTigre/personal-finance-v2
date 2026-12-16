package com.tigtech.persfinance.catalog.api;

import lombok.Data;

/** One country's catalogue at a glance. Counts only. Country null: entries with no country. */
@Data
public class CountryOverviewResponse {
    private String country;
    /** English name, from the admin's country list or the code. */
    private String name;
    private long stores;
    private long storesWithLogo;
    private long storesVerified;
    private long rules;
    /** Payments linked to this country's stores. */
    private long payments;
    private long banks;
    private long banksWithLogo;
    private long banksVerified;
    /** Open accounts at this country's banks: where users are. */
    private long accounts;
}
