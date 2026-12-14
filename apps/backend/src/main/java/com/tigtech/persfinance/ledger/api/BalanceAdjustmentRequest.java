package com.tigtech.persfinance.ledger.api;

import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.math.BigDecimal;

/** The account's real balance, as the user reads it in their bank. */
@Data
public class BalanceAdjustmentRequest {
    @NotNull
    private BigDecimal balance;
}
