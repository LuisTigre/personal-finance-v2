package com.tigtech.persfinance.analytics.api;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

@Data
public class CreateTagRequest {
    @NotBlank(message = "Tag label is required")
    private String label;

    private String color;
    private String dotColor;
    private String hex;
}
