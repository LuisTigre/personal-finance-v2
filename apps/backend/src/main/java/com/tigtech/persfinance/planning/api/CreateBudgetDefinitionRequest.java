package com.tigtech.persfinance.planning.api;
import com.tigtech.persfinance.planning.domain.BudgetPeriodType;
import com.tigtech.persfinance.ledger.domain.Category;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

@Data
public class CreateBudgetDefinitionRequest {

    @NotBlank(message = "Name is required")
    private String name;

    @NotNull(message = "Category ID is required")
    private UUID categoryId;

    @NotBlank(message = "Currency is required")
    @Size(min = 3, max = 3)
    private String currency;

    @NotNull(message = "Period type is required")
    private BudgetPeriodType periodType;

    @NotNull(message = "Limit amount is required")
    @DecimalMin(value = "0.01", message = "Limit amount must be greater than 0")
    private BigDecimal limitAmount;

    private LocalDate customStartDate;
    private LocalDate customEndDate;
}
