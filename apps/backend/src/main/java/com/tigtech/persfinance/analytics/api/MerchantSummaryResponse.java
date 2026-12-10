package com.tigtech.persfinance.analytics.api;

import lombok.Builder;
import lombok.Data;

import java.math.BigDecimal;

@Data
@Builder
public class MerchantSummaryResponse {

    private String name;

    private BigDecimal amount;

    private long transactionCount;
}