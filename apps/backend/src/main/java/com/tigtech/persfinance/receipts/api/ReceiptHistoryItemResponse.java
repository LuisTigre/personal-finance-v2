package com.tigtech.persfinance.receipts.api;

import lombok.Builder;
import lombok.Data;

@Data
@Builder
public class ReceiptHistoryItemResponse {
    private Integer id;
    private String imageFilename;
    private String status;
    private String retailer;
    private String receiptDate;
    private Double totalPaid;
    private String createdAt;
}
