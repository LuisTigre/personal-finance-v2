package com.tigtech.persfinance.shared.domain;

/** Hex color stored on a store. Blank leaves the existing color unchanged. */
public final class BrandColors {

    private BrandColors() {
    }

    public static String normalize(String raw) {
        if (raw == null) {
            return null;
        }
        String trimmed = raw.trim();
        if (trimmed.isEmpty()) {
            return null;
        }
        if (trimmed.matches("(?i)#[0-9a-f]{3}")) {
            char r = trimmed.charAt(1);
            char g = trimmed.charAt(2);
            char b = trimmed.charAt(3);
            return ("#" + r + r + g + g + b + b).toLowerCase();
        }
        if (!trimmed.matches("(?i)#[0-9a-f]{6}")) {
            throw new IllegalArgumentException("Color must be a hex color like #E30613");
        }
        return trimmed.toLowerCase();
    }
}
