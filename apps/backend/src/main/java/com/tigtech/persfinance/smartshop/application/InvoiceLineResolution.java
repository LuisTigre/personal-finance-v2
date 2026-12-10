package com.tigtech.persfinance.smartshop.application;

import java.math.BigDecimal;
import java.util.UUID;

public record InvoiceLineResolution(
        UUID invoiceItemId,
        UUID catalogItemId,
        BigDecimal confidence,
        boolean identifiedByAlias,
        boolean needsReview
) {}
