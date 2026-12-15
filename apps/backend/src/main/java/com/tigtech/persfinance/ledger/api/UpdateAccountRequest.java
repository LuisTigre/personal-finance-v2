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
public class UpdateAccountRequest {
    @NotBlank(message = "Name is required")
    private String name;

    @NotBlank(message = "Currency is required")
    @Size(min = 3, max = 3)
    private String currency;

    /** Current balance. Negative is allowed (overdraft or credit-card debt). */
    private BigDecimal balance;

    private String provider;

    /** Registry bank. Null clears the link. */
    private UUID bankId;

    private String maskedNumber;
    /** For a debt: the planned monthly payment. Null keeps the current plan; zero removes it. */
    private BigDecimal monthlyPayment;
    /** For a debt: its debt type. Null keeps the current type; use clearDebtType to remove it. */
    private UUID debtTypeId;
    /** True removes the debt type (the debt shows under "No type"). */
    private boolean clearDebtType;

    @NotNull(message = "Account type is required")
    private AccountType accountType;

    @NotNull(message = "Account category is required")
    private AccountCategory category;
}
