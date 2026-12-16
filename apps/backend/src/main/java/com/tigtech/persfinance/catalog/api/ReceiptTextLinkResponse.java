package com.tigtech.persfinance.catalog.api;

import lombok.Builder;
import lombok.Data;

/** The product a receipt text now points at, and how many earlier purchases were linked to it. */
@Data
@Builder
public class ReceiptTextLinkResponse {
    private ProductAdminResponse product;
    private int purchasesLinked;
}
