package com.tigtech.persfinance.smartshop.application;

import java.text.Normalizer;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Cleans receipt OCR and compares it with a store name or alias. */
final class StoreNameMatch {

    private static final Pattern QUOTED = Pattern.compile("[\"“”«»']([^\"“”«»']+)[\"“”«»']");
    /**
     * A store or terminal code in a card statement: "Z7180", "K.1", "#12", "NR.5", "4411".
     * Up to three letters, then a digit; a plain number needs three digits so "Studio 54" stays.
     */
    private static final Pattern STORE_CODE = Pattern.compile("(?i)^(?:[#№]?\\d{3,}|[a-z]{1,3}[.#\\-/]?\\d[\\w.\\-/]*|#\\d+)$");
    /** Company forms at the end of a name: "sp. z o.o.", "S.A.", "GmbH", "Ltd". */
    private static final Pattern LEGAL_FORM = Pattern.compile(
            "(?i)[\\s,]+(?:sp\\.?\\s*z\\.?\\s*o\\.?\\s*o\\.?|sp\\.?\\s*[jk]\\.?|s\\.?\\s*a\\.?|gmbh|ltd\\.?|inc\\.?|llc|s\\.?r\\.?o\\.?|lda\\.?)\\s*$");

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
        base = stripTrailingNoise(cutAtStoreCode(base));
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

    /**
     * Card statements put the brand first and the store code after it: "ZABKA Z7180 K.1",
     * "SHELL 1234 WARSZAWA". Keeps the words before the first code when they hold at least
     * three letters, so a name that starts with a number ("7-Eleven") is left alone.
     */
    static String cutAtStoreCode(String value) {
        if (value == null) {
            return "";
        }
        String[] words = value.trim().split("\\s+");
        StringBuilder kept = new StringBuilder();
        for (String word : words) {
            if (STORE_CODE.matcher(word).matches() && letters(kept) >= 3) {
                break;
            }
            if (kept.length() > 0) kept.append(' ');
            kept.append(word);
        }
        String result = kept.toString();
        String previous;
        do {
            previous = result;
            result = LEGAL_FORM.matcher(result).replaceFirst("").trim();
        } while (!result.equals(previous) && letters(result) >= 3);
        return letters(result) >= 3 ? result : previous;
    }

    private static int letters(CharSequence value) {
        int count = 0;
        for (int i = 0; i < value.length(); i++) {
            if (Character.isLetter(value.charAt(i))) count++;
        }
        return count;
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
