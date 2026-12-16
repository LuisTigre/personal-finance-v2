package com.tigtech.persfinance.catalog.api;

import lombok.Builder;
import lombok.Data;

import java.util.List;
import java.util.Map;

/** The admin's start page: the whole catalogue, each country, and what is waiting. */
@Data
@Builder
public class CatalogOverviewResponse {
    private CountryOverviewResponse totals;
    /** Countries with the most accounts first. */
    private List<CountryOverviewResponse> countries;
    /** Waiting work, as on the to-do list: REPORTED, MISSING_LOGO, REVIEW_LOGO. */
    private Map<String, Integer> todo;
    /** Receipt texts seen on receipts that point at no product yet. */
    private long receiptTextsToLink;
}
