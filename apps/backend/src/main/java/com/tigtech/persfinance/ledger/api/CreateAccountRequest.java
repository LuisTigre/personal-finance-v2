package com.tigtech.persfinance.ledger.api;
import com.tigtech.persfinance.ledger.domain.Account;
import com.tigtech.persfinance.ledger.domain.AccountType;
import com.tigtech.persfinance.ledger.domain.AccountCategory;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Data;

import java.math.BigDecimal;
import java.util.UUID;

@Data
public class CreateAccountRequest {
    @NotBlank(message = "Name is required")
    private String name;

    @NotBlank(message = "Currency is required")
    @Size(min = 3, max = 3)
    private String currency;

    /** Opening balance. Negative is allowed (overdraft or credit-card debt). */
    private BigDecimal initialBalance;

    private String provider;

    /** Registry bank. Null when the account is cash or an unmatched provider. */
    private UUID bankId;

    private String maskedNumber;
    /** For a debt: the planned monthly payment. Optional. */
    private BigDecimal monthlyPayment;
    /** For a debt: its debt type (from /debt-types). Optional; ignored for other accounts. */
    private UUID debtTypeId;

    @NotNull(message = "Account type is required")
    private AccountType accountType;

    @NotNull(message = "Account category is required")
    private AccountCategory category;
}
