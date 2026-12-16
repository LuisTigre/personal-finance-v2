package com.tigtech.persfinance.catalog.api;

import lombok.Builder;
import lombok.Data;

import java.util.List;
import java.util.UUID;

/** What happened to each line of an import. */
@Data
@Builder
public class StoreImportResponse {
    private boolean dryRun;
    /** Added (or, on a dry run, that would be added). */
    private int ready;
    /** Already there: the same name in the same country, a rule already in use, or repeated in the list. */
    private int skipped;
    /** Lines with a mistake, e.g. a country that is not a two-letter code. */
    private int invalid;
    private List<Row> rows;

    public enum Status { READY, CREATED, EXISTS, DUPLICATE, INVALID }

    @Data
    @Builder
    public static class Row {
        /** Line number in the text, from 1. */
        private int line;
        private String name;
        private String country;
        private List<String> rules;
        private Status status;
        /** Why a line was skipped or refused. */
        private String message;
        private UUID storeId;
    }
}
