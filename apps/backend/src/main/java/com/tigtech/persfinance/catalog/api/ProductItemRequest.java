package com.tigtech.persfinance.catalog.api;

import lombok.Data;

/** A brand and size of a product, e.g. Mlekovita 1 L. When editing, null leaves a field as it is. */
@Data
public class ProductItemRequest {
    private String brand;
    private String packageSize;
    private String acronym;
    /** EAN printed under the barcode, 8 to 14 digits. */
    private String barcode;
}
