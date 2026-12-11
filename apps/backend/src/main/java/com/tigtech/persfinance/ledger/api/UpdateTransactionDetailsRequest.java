package com.tigtech.persfinance.ledger.api;

import lombok.Data;

import java.math.BigDecimal;

@Data
public class UpdateTransactionDetailsRequest {
    private String description;
    private BigDecimal amount;
    /** Store name shown on the transaction and linked in the stores registry. */
    private String merchant;
    /** Store badge, at most 5 letters. Blank clears it so the tile uses the first letter. */
    private String acronym;
    /** http(s) image used as the store logo. Blank clears it. */
    private String logoUrl;
    /** Tile background, #RRGGBB. Blank leaves the stored color unchanged. */
    private String primaryColor;
    /** Tile text color, #RRGGBB. Blank leaves the stored color unchanged. */
    private String secondaryColor;
}
