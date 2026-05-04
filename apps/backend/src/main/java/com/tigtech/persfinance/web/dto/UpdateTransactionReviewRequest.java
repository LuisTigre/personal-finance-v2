package com.tigtech.persfinance.web.dto;

import lombok.Data;

@Data
public class UpdateTransactionReviewRequest {
    @com.fasterxml.jackson.annotation.JsonProperty("isReviewed")
    private Boolean isReviewed;
}
