package com.tigtech.persfinance.ledger.domain;

import java.util.Arrays;
import java.util.List;
import java.util.Locale;

/**
 * Normalises text for the transaction search: lower case and accents removed,
 * so "Água" and "agua" compare equal. The database applies the same mapping with
 * TRANSLATE(LOWER(x), FROM_CHARS, TO_CHARS), which exists in PostgreSQL and H2
 * without any extension; Java and SQL must therefore use these two strings.
 * Covers Portuguese, Polish, Spanish and French letters, in lower and upper case:
 * with some PostgreSQL collations (such as "C") LOWER leaves non-ASCII capitals
 * as they are ("ŻABKA" becomes "Żabka"), so the capitals are mapped here too.
 * Add a letter by appending it to FROM_CHARS and its plain form at the same
 * position in TO_CHARS (lower case first half, upper case second half).
 */
public final class SearchText {

    public static final String FROM_CHARS = "áàâãäåāăąçćčďđéèêëēęěíìîïīłľńñňóòôõöøōőřśšşťúùûüūůűýÿźżžÁÀÂÃÄÅĀĂĄÇĆČĎĐÉÈÊËĒĘĚÍÌÎÏĪŁĽŃÑŇÓÒÔÕÖØŌŐŘŚŠŞŤÚÙÛÜŪŮŰÝŸŹŻŽ";
    public static final String TO_CHARS   = "aaaaaaaaacccddeeeeeeeiiiiillnnnoooooooorssstuuuuuuuyyzzzaaaaaaaaacccddeeeeeeeiiiiillnnnoooooooorssstuuuuuuuyyzzz";

    /** Shortest term the search accepts. */
    public static final int MIN_LENGTH = 2;

    /** More words than this are ignored, to keep the query bounded. */
    public static final int MAX_WORDS = 8;

    static {
        if (FROM_CHARS.length() != TO_CHARS.length()) {
            throw new IllegalStateException("SearchText FROM_CHARS and TO_CHARS must have the same length");
        }
    }

    private SearchText() {
    }

    /** Lower case, accents removed, same mapping as the SQL side. */
    public static String normalize(String text) {
        if (text == null) {
            return "";
        }
        String lower = text.toLowerCase(Locale.ROOT);
        StringBuilder out = new StringBuilder(lower.length());
        for (int i = 0; i < lower.length(); i++) {
            char c = lower.charAt(i);
            int at = FROM_CHARS.indexOf(c);
            out.append(at >= 0 ? TO_CHARS.charAt(at) : c);
        }
        return out.toString();
    }

    /** Normalised words of a search term, in order, without repeats. */
    public static List<String> words(String term) {
        String normalized = normalize(term).trim();
        if (normalized.isEmpty()) {
            return List.of();
        }
        return Arrays.stream(normalized.split("\\s+"))
                .distinct()
                .limit(MAX_WORDS)
                .toList();
    }

    /** The term as one normalised phrase, words separated by single spaces. */
    public static String phrase(String term) {
        return String.join(" ", normalize(term).trim().split("\\s+"));
    }

    /** True when the text contains every word, in any order. */
    public static boolean containsAllWords(String text, List<String> words) {
        String normalized = normalize(text);
        for (String word : words) {
            if (!normalized.contains(word)) {
                return false;
            }
        }
        return !words.isEmpty();
    }

    /** True when the text contains the whole phrase. */
    public static boolean containsPhrase(String text, String phrase) {
        return !phrase.isEmpty() && normalize(text).contains(phrase);
    }

    /** A LIKE pattern that finds the word anywhere, with %, _ and \ escaped (escape char \). */
    public static String likePattern(String word) {
        String escaped = word.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
        return "%" + escaped + "%";
    }
}
