package com.tigtech.persfinance.web.dto.budget;

import com.tigtech.persfinance.domain.BudgetPeriodType;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Size;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

@Data
public class UpdateBudgetDefinitionRequest {

    private String name;
    private UUID categoryId;

    @Size(min = 3, max = 3)
    private String currency;

    private BudgetPeriodType periodType;

    @DecimalMin(value = "0.01", message = "Limit amount must be greater than 0")
    private BigDecimal limitAmount;

    private LocalDate customStartDate;
    private LocalDate customEndDate;
    private Boolean active;
}
