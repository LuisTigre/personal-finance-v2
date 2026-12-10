package com.tigtech.persfinance.smartshop.application;

import java.math.BigDecimal;
import java.util.UUID;

/**
 * Identifies a receipt line when no stored alias matches.
 * The alias lookup calls this only after the catalog miss.
 */
public interface ProductIdentifier {

    Identification identify(String storeExternalId, String rawReceiptText);

    record Identification(UUID catalogItemId, BigDecimal confidence) {}
}
