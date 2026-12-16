package com.tigtech.persfinance.catalog.api;

import com.tigtech.persfinance.catalog.domain.CatalogReportStatus;
import lombok.Data;

/** RESOLVED (fixed) or REJECTED (left as it was). Closes every open report on the same entry. */
@Data
public class ResolveReportRequest {
    private CatalogReportStatus status;
}
