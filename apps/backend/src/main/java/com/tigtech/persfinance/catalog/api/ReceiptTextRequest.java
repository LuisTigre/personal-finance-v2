package com.tigtech.persfinance.catalog.api;

import lombok.Data;

import java.util.UUID;

/** How one store prints an item on its receipts, e.g. Biedronka: "MLEKOVITA MLEKO 3,2% 1L". */
@Data
public class ReceiptTextRequest {
    private UUID storeId;
    private String text;
}
