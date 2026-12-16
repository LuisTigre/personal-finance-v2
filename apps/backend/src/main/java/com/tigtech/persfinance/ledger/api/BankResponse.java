package com.tigtech.persfinance.ledger.api;

import lombok.Builder;
import lombok.Data;

import java.util.UUID;

@Data
@Builder
public class BankResponse {
    private UUID id;
    private String externalId;
    private String fullName;
    private String acronym;
    private String swiftBic;
    private String country;
    private String defaultCurrency;
    private String primaryColor;
    private String secondaryColor;
    private String logoUrl;
    /** True when an admin verified the bank: its badge and logo are locked. */
    private boolean verified;
}
