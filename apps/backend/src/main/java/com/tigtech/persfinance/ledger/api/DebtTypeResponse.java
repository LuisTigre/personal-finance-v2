package com.tigtech.persfinance.ledger.api;

import java.util.UUID;

/** A kind of debt, with how many active debt accounts use it. */
public record DebtTypeResponse(UUID id, String name, String emoji, int sortOrder, long accountCount) {
}
