package com.tigtech.persfinance.storage;

public record ReceiptBytes(String objectKey, String fileName, String contentType, byte[] bytes) {
}
