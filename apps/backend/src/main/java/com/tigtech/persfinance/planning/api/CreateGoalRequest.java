package com.tigtech.persfinance.planning.api;
import com.tigtech.persfinance.planning.domain.Goal;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.math.BigDecimal;

@Data
public class CreateGoalRequest {

    @NotBlank(message = "Goal name is required")
    private String name;

    private String emoji;

    private String description;

    @NotNull(message = "Target amount is required")
    private BigDecimal targetAmount;

    private BigDecimal initialAmount;
}
