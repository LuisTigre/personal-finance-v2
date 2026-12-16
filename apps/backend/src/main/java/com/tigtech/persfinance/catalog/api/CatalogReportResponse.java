package com.tigtech.persfinance.catalog.api;

import com.tigtech.persfinance.catalog.domain.CatalogReportReason;
import com.tigtech.persfinance.catalog.domain.CatalogReportStatus;
import com.tigtech.persfinance.catalog.domain.CatalogTargetType;
import lombok.Builder;
import lombok.Data;

import java.time.Instant;
import java.util.UUID;

@Data
@Builder
public class CatalogReportResponse {
    private UUID id;
    private CatalogTargetType targetType;
    private UUID targetId;
    private CatalogReportReason reason;
    private String comment;
    private String suggestedLogoUrl;
    private String merchantRaw;
    private CatalogReportStatus status;
    private Instant createdAt;
}
