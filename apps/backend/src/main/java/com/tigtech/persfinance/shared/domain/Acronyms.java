package com.tigtech.persfinance.shared.domain;

/** Store and bank badges: at most five letters. Blank means "use the first letter of the name". */
public final class Acronyms {

    public static final int MAX_LENGTH = 5;

    private Acronyms() {
    }

    public static String normalize(String raw) {
        if (raw == null) {
            return null;
        }
        String letters = raw.trim().replaceAll("[^\\p{L}\\p{N}]", "");
        if (letters.isEmpty()) {
            return null;
        }
        if (letters.length() > MAX_LENGTH) {
            letters = letters.substring(0, MAX_LENGTH);
        }
        return letters;
    }

    /** First letters of a name, used when a store is created from a receipt. */
    public static String fromName(String name) {
        return normalize(name);
    }
}
