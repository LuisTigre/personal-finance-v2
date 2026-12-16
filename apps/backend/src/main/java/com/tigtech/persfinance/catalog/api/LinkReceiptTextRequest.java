package com.tigtech.persfinance.catalog.api;

import lombok.Data;

import java.util.UUID;

/** The product item (brand and size) a receipt text is. */
@Data
public class LinkReceiptTextRequest {
    private UUID itemId;
}
