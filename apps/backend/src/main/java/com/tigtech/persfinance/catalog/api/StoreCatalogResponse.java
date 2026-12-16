package com.tigtech.persfinance.catalog.api;

import lombok.Builder;
import lombok.Data;

import java.time.Instant;
import java.util.UUID;

/** A store in the shared catalogue, as an admin sees it. */
@Data
@Builder
public class StoreCatalogResponse {
    private UUID id;
    private String externalId;
    private String fullName;
    private String acronym;
    private String country;
    private String primaryColor;
    private String secondaryColor;
    private String logoUrl;
    private boolean verified;
    private Instant verifiedAt;
}
