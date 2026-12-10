package com.tigtech.persfinance.smartshop.application;

import org.springframework.stereotype.Component;

import java.math.BigDecimal;

/**
 * Fallback identifier used when a receipt line has no alias.
 * It does not assign a catalog item, so the line stays for manual registration.
 */
@Component
public class ManualReviewProductIdentifier implements ProductIdentifier {

    @Override
    public Identification identify(String storeExternalId, String rawReceiptText) {
        return new Identification(null, BigDecimal.ZERO);
    }
}
