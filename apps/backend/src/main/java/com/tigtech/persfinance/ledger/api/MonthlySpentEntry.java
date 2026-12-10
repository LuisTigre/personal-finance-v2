package com.tigtech.persfinance.ledger.api;

import lombok.Builder;
import lombok.Data;

import java.math.BigDecimal;

@Data
@Builder
public class MonthlySpentEntry {

    private int year;

    /** 1 = January … 12 = December */
    private int month;

    private BigDecimal spent;
}
