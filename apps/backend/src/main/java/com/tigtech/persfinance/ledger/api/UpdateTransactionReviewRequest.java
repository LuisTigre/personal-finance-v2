package com.tigtech.persfinance.ledger.api;

import lombok.Data;

@Data
public class UpdateTransactionReviewRequest {
    @com.fasterxml.jackson.annotation.JsonProperty("isReviewed")
    private Boolean isReviewed;
}
