package com.tigtech.persfinance.analytics.api;

import lombok.Builder;
import lombok.Data;

@Data
@Builder
public class TagResponse {
    private String id;
    private String label;
    private String color;
    private String dotColor;
    private String hex;
}
