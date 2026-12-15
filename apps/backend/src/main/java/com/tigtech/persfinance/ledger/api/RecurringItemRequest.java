package com.tigtech.persfinance.ledger.api;

import com.tigtech.persfinance.ledger.domain.RecurringAmountMode;
import com.tigtech.persfinance.ledger.domain.RecurringAutoReview;
import com.tigtech.persfinance.ledger.domain.RecurringFrequencyUnit;
import com.tigtech.persfinance.ledger.domain.TransactionType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

/** A recurring bill, subscription or income, as created or edited. Optional fields keep their defaults. */
@Data
public class RecurringItemRequest {
    @NotBlank(message = "Name is required")
    @Size(max = 120)
    private String name;
    @Size(max = 16)
    private String emoji;
    /** EXPENSE (default) or INCOME. */
    private TransactionType type;
    @Size(max = 120)
    private String merchantPattern;
    private UUID categoryId;
    private UUID accountId;
    @NotNull(message = "Amount is required")
    private BigDecimal amount;
    private RecurringAmountMode amountMode;
    private BigDecimal amountMin;
    private BigDecimal amountMax;
    /** Defaults to the environment's base currency. */
    @Size(min = 3, max = 3)
    private String currency;
    private RecurringFrequencyUnit frequencyUnit;
    private Integer frequencyInterval;
    @NotNull(message = "Next date is required")
    private LocalDate nextDate;
    private RecurringAutoReview autoReview;
    private Boolean active;
    private String notes;
}
