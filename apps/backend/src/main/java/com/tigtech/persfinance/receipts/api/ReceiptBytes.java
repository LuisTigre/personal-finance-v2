package com.tigtech.persfinance.receipts.api;

public record ReceiptBytes(String objectKey, String fileName, String contentType, byte[] bytes) {
}
