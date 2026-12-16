package com.tigtech.persfinance.catalog.api;

import lombok.Builder;
import lombok.Data;

/** Which store a merchant text would land on, or the name of the store it would create. */
@Data
@Builder
public class MerchantPreviewResponse {
    private String text;
    /** The text after store numbers and company forms are removed. */
    private String cleaned;
    /** The existing store it matches, or null. */
    private StoreCatalogResponse store;
    /** When no store matches: the name of the store that would be created. */
    private String newStoreName;
}
