package com.tigtech.persfinance.catalog.api;

import lombok.AllArgsConstructor;
import lombok.Data;

/** A country and how many stores it has. Country null: stores with no country. */
@Data
@AllArgsConstructor
public class StoreCountryResponse {
    private String country;
    private long stores;
}
