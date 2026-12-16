package com.tigtech.persfinance.catalog.api;

import lombok.Builder;
import lombok.Data;

import java.util.List;
import java.util.Map;

@Data
@Builder
public class CatalogTasksResponse {
    /** Reported first, then missing logos, then unverified logos to review. */
    private List<CatalogTaskResponse> tasks;
    /** Number of tasks per type. */
    private Map<String, Integer> counts;
}
