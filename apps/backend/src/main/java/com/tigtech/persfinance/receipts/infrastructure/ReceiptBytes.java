package com.tigtech.persfinance.receipts.infrastructure;

public record ReceiptBytes(String objectKey, String fileName, String contentType, byte[] bytes) {
}
