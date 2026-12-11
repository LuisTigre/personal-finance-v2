package com.tigtech.persfinance.smartshop.application;

import java.text.Normalizer;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Cleans receipt OCR and compares it with a store name or alias. */
final class StoreNameMatch {

    private static final Pattern QUOTED = Pattern.compile("[\"“”«»']([^\"“”«»']+)[\"“”«»']");

    private StoreNameMatch() {
    }

    /**
     * Drops surrounding quotes, trailing store numbers and timestamp scraps,
     * and keeps the merchant name. A quoted name wins over the text around it.
     */
    static String clean(String raw) {
        if (raw == null) {
            return "";
        }
        String trimmed = raw.trim().replaceAll("\\s+", " ");
        if (trimmed.isEmpty()) {
            return "";
        }
        String quoted = longestQuotedName(trimmed);
        String base = quoted != null ? quoted : trimmed;
        base = stripTrailingNoise(base);
        if (base.isEmpty()) {
            base = stripTrailingNoise(trimmed.replaceAll("[\"“”«»']", " "));
        }
        return base.replaceAll("\\s+", " ").trim();
    }

    /** Title-case a name that arrived in all capitals or all lowercase. Mixed case is kept. */
    static String displayForm(String cleaned) {
        if (cleaned == null || cleaned.isBlank()) {
            return "";
        }
        boolean lower = false;
        boolean upper = false;
        for (int i = 0; i < cleaned.length(); i++) {
            char c = cleaned.charAt(i);
            if (Character.isLowerCase(c)) lower = true;
            if (Character.isUpperCase(c)) upper = true;
        }
        if (lower && upper) {
            return cleaned;
        }
        StringBuilder out = new StringBuilder();
        for (String word : cleaned.split(" ")) {
            if (word.isEmpty()) continue;
            if (out.length() > 0) out.append(' ');
            out.append(Character.toUpperCase(word.charAt(0)));
            if (word.length() > 1) {
                out.append(word.substring(1).toLowerCase(Locale.ROOT));
            }
        }
        return out.toString();
    }

    static String normalize(String value) {
        if (value == null) {
            return "";
        }
        return Normalizer.normalize(value, Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "")
                .toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9]+", " ")
                .trim()
                .replaceAll(" +", " ");
    }

    /** Exact normalized equality, or the candidate appears as its own word. */
    static boolean mentions(String merchant, String candidate) {
        String hay = normalize(merchant);
        String needle = normalize(candidate);
        if (hay.isEmpty() || needle.isEmpty()) {
            return false;
        }
        if (hay.equals(needle)) {
            return true;
        }
        return needle.length() >= 4 && (" " + hay + " ").contains(" " + needle + " ");
    }

    private static String longestQuotedName(String value) {
        Matcher matcher = QUOTED.matcher(value);
        String best = null;
        while (matcher.find()) {
            String inner = stripTrailingNoise(matcher.group(1).trim());
            if (!inner.chars().anyMatch(Character::isLetter)) {
                continue;
            }
            if (best == null || inner.length() > best.length()) {
                best = inner;
            }
        }
        return best;
    }

    private static String stripTrailingNoise(String value) {
        String current = value == null ? "" : value.trim();
        String previous;
        do {
            previous = current;
            current = current.replaceFirst("(?i)\\s+\\d{1,2}[:.\\-]\\d{1,2}(?:[:.\\-]\\d{1,2})?\\s*$", "");
            current = current.replaceFirst("\\s+\\d{1,6}\\s*$", "");
            current = current.replaceFirst("[\\s,;|/]+$", "").trim();
        } while (!current.equals(previous));
        return current;
    }
}
