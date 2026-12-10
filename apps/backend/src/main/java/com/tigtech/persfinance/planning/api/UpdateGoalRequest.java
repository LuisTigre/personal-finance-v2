package com.tigtech.persfinance.planning.api;

import lombok.Data;

import java.math.BigDecimal;

@Data
public class UpdateGoalRequest {

    private String name;

    private String emoji;

    private String description;

    private BigDecimal targetAmount;

    private BigDecimal initialAmount;
}
