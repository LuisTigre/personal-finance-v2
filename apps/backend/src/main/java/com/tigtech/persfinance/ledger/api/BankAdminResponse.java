package com.tigtech.persfinance.ledger.api;

import lombok.Builder;
import lombok.Data;

/** A bank as an admin sees it: the bank and how many accounts use it. No account data. */
@Data
@Builder
public class BankAdminResponse {
    private BankResponse bank;
    private long accounts;
}
