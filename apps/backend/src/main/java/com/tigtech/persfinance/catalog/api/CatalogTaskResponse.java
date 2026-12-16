package com.tigtech.persfinance.catalog.api;

import com.tigtech.persfinance.catalog.domain.CatalogTargetType;
import lombok.Builder;
import lombok.Data;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/** One thing for an admin to look at in the shared catalogue. */
@Data
@Builder
public class CatalogTaskResponse {
    /** REPORTED (users reported a problem), MISSING_LOGO, or REVIEW_LOGO (unverified logo to check). */
    private String type;
    private CatalogTargetType targetType;
    private UUID targetId;
    private String name;
    private String acronym;
    private String country;
    private String logoUrl;
    private String primaryColor;
    private String secondaryColor;
    private boolean verified;
    /** How many payments use it (stores). Banks: null. */
    private Long usage;
    /** When its name, badge, colours or logo last changed. */
    private Instant updatedAt;
    /** Open reports, newest first. Empty unless type is REPORTED. */
    private List<CatalogReportResponse> reports;
}
