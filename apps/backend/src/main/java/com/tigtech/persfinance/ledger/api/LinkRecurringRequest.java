package com.tigtech.persfinance.ledger.api;

import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.time.LocalDate;
import java.util.UUID;

/** Links a transaction to the recurring item it pays. */
@Data
public class LinkRecurringRequest {
    @NotNull(message = "Recurring item is required")
    private UUID recurringItemId;
    /** The payment's day in the user's time zone; defaults to its UTC day. Moves the next date past it. */
    private LocalDate paidOn;
}
