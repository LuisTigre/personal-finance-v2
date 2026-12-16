package com.tigtech.persfinance.catalog.api;

import com.tigtech.persfinance.catalog.domain.CatalogReportReason;
import com.tigtech.persfinance.catalog.domain.CatalogTargetType;
import lombok.Data;

import java.util.UUID;

@Data
public class CreateCatalogReportRequest {
    private CatalogTargetType targetType;
    private UUID targetId;
    private CatalogReportReason reason;
    /** Optional, up to 500 characters. */
    private String comment;
    /** Optional http(s) image link the user thinks is right. */
    private String suggestedLogoUrl;
    /** Optional: merchant as the bank gave it on the payment, e.g. "ZABKA Z7180 K.1". */
    private String merchantRaw;
}
