package com.tigtech.persfinance.receipts.infrastructure;

import java.util.Locale;
import java.util.UUID;
import java.util.regex.Pattern;

/**
 * Object keys for private receipt files. The database stores the key, not the file bytes.
 */
public final class ReceiptObjectKeys {

    private static final Pattern FILE_NAME = Pattern.compile("[A-Za-z0-9][A-Za-z0-9._-]{0,180}");

    private ReceiptObjectKeys() {
    }

    public static String newFileName(String originalFilename) {
        return UUID.randomUUID() + suffix(originalFilename);
    }

    public static String objectKey(UUID environmentId, String fileName) {
        return "receipts/" + environmentId + "/" + requireFileName(fileName);
    }

    public static String requireFileName(String fileName) {
        if (fileName == null || fileName.indexOf('/') >= 0 || fileName.indexOf('\\') >= 0
                || fileName.contains("..") || !FILE_NAME.matcher(fileName).matches()) {
            throw new IllegalArgumentException("Invalid receipt file name");
        }
        return fileName;
    }

    public static void requireOwned(UUID environmentId, String objectKey) {
        String prefix = "receipts/" + environmentId + "/";
        if (objectKey == null || !objectKey.startsWith(prefix)) {
            throw new IllegalArgumentException("Receipt file does not belong to this environment");
        }
        requireFileName(objectKey.substring(prefix.length()));
    }

    public static String fileNameFromKey(String objectKey) {
        if (objectKey == null || objectKey.isBlank()) {
            throw new IllegalArgumentException("Invalid receipt object key");
        }
        int slash = objectKey.lastIndexOf('/');
        return requireFileName(slash < 0 ? objectKey : objectKey.substring(slash + 1));
    }

    public static String localFallbackName(UUID environmentId, String fileName) {
        return environmentId + "_" + requireFileName(fileName);
    }

    public static String contentTypeFor(String fileName) {
        String lower = fileName.toLowerCase(Locale.ROOT);
        if (lower.endsWith(".pdf")) return "application/pdf";
        if (lower.endsWith(".png")) return "image/png";
        if (lower.endsWith(".gif")) return "image/gif";
        if (lower.endsWith(".webp")) return "image/webp";
        if (lower.endsWith(".heic") || lower.endsWith(".heif")) return "image/heic";
        return "image/jpeg";
    }

    private static String suffix(String originalFilename) {
        if (originalFilename == null) {
            return "";
        }
        int dot = originalFilename.lastIndexOf('.');
        if (dot < 0 || dot == originalFilename.length() - 1) {
            return "";
        }
        String extension = originalFilename.substring(dot).toLowerCase(Locale.ROOT);
        if (extension.matches("\\.(jpg|jpeg|png|webp|gif|pdf|heic|heif)")) {
            return extension;
        }
        return "";
    }
}
