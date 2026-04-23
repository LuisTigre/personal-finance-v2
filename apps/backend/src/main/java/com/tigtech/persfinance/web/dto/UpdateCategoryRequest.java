package com.tigtech.persfinance.web.dto;

import com.tigtech.persfinance.domain.TransactionType;
import lombok.Data;

@Data
public class UpdateCategoryRequest {

    private String name;

    private String emoji;

    private String colorClass;

    private Boolean recurring;

    private TransactionType type;
}
