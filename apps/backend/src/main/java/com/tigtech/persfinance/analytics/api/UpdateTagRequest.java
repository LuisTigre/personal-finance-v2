package com.tigtech.persfinance.analytics.api;

import lombok.Data;

@Data
public class UpdateTagRequest {
    private String label;
    private String color;
    private String dotColor;
    private String hex;
}
