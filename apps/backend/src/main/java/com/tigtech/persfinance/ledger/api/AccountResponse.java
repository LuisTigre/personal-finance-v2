package com.tigtech.persfinance.ledger.api;
import com.tigtech.persfinance.ledger.domain.AccountType;
import com.tigtech.persfinance.ledger.domain.AccountCategory;

import lombok.Builder;
import lombok.Data;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Data
@Builder
public class AccountResponse {
    private UUID id;
    private String name;
    private String currency;
    private BigDecimal balance;
    private String provider;
    private UUID bankId;
    private String maskedNumber;
    /** For a debt: the planned monthly payment. Null when there is no plan. */
    private BigDecimal monthlyPayment;
    /** For a debt: its debt type. Null when it has none or is not a debt. */
    private UUID debtTypeId;
    private String debtTypeName;
    private String debtTypeEmoji;
    private AccountType accountType;
    private AccountCategory category;
    private Instant createdAt;
    private String authorName;
    private String updatedByName;
}
