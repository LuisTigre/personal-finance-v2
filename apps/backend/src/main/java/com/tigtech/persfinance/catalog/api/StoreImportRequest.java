package com.tigtech.persfinance.catalog.api;

import lombok.Data;

/**
 * Stores to add at once, one per line: name, country, rules, badge, colour, logo. Columns are
 * separated by a tab, a semicolon or a comma; several rules are separated by "|". Only the name
 * is required. A first line starting with "name" is a header; lines starting with "#" are ignored.
 */
@Data
public class StoreImportRequest {
    private String text;
    /** True: check every line and report what would happen, saving nothing. */
    private boolean dryRun;
}
