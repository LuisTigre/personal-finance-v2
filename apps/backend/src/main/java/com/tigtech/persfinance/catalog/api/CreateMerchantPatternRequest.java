package com.tigtech.persfinance.catalog.api;

import lombok.Data;

/** A new rule. Country is optional; leave it empty for every country. */
@Data
public class CreateMerchantPatternRequest {
    private String pattern;
    private String country;
    private Integer priority;
}
