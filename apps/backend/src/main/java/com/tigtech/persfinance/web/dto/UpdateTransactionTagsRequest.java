package com.tigtech.persfinance.web.dto;

import lombok.Data;

import java.util.List;

@Data
public class UpdateTransactionTagsRequest {
    private List<String> tagIds;
}
