package com.tigtech.persfinance.shared.domain;

/** Image link stored on a store or bank. Blank clears the logo. */
public final class LogoUrls {

    public static final int MAX_LENGTH = 512;

    private LogoUrls() {
    }

    public static String normalize(String raw) {
        if (raw == null) {
            return null;
        }
        String trimmed = raw.trim();
        if (trimmed.isEmpty()) {
            return null;
        }
        if (trimmed.length() > MAX_LENGTH) {
            throw new IllegalArgumentException("Logo link is too long");
        }
        return trimmed;
    }
}
