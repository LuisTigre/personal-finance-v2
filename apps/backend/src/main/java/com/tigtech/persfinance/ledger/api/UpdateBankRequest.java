package com.tigtech.persfinance.ledger.api;

import lombok.Data;

@Data
public class UpdateBankRequest {
    /** Badge, at most 5 letters. Blank clears it so the mark uses the first letter of the name. */
    private String acronym;
    /** http(s) image used as the bank logo. Blank clears it. */
    private String logoUrl;
}
