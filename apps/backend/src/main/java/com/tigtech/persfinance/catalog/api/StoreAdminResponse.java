package com.tigtech.persfinance.catalog.api;

import lombok.Builder;
import lombok.Data;

import java.util.List;

/** A store with its usage, the bank spellings that point at it, and its rules. No payment data. */
@Data
@Builder
public class StoreAdminResponse {
    private StoreCatalogResponse store;
    private long payments;
    private List<String> aliases;
    private List<MerchantPatternResponse> patterns;
}
