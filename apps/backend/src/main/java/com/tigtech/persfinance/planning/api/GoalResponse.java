package com.tigtech.persfinance.planning.api;

import lombok.Builder;
import lombok.Data;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Data
@Builder
public class GoalResponse {

    private UUID id;

    private String name;

    private String emoji;

    private String description;

    private BigDecimal targetAmount;

    private BigDecimal initialAmount;

    private Instant createdAt;

    private Instant updatedAt;
}
