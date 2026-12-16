package com.tigtech.persfinance.catalog.api;

import lombok.Builder;
import lombok.Data;

import java.time.Instant;
import java.util.UUID;

/** An admin rule: merchant text with these words belongs to this store. */
@Data
@Builder
public class MerchantPatternResponse {
    private UUID id;
    private UUID storeId;
    private String pattern;
    /** Two-letter country, or null for every country. */
    private String country;
    private int priority;
    private Instant createdAt;
}
