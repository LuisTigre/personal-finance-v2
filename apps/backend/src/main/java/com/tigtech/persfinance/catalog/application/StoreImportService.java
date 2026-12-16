package com.tigtech.persfinance.catalog.application;

import com.tigtech.persfinance.catalog.api.StoreImportResponse;
import com.tigtech.persfinance.identity.application.PlatformAdmins;
import com.tigtech.persfinance.identity.domain.User;
import com.tigtech.persfinance.smartshop.application.StoreCatalogOps;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.server.ResponseStatusException;

import java.text.Normalizer;
import java.util.*;

/**
 * Admins add many stores at once, so a new country starts with its common stores already known
 * and payments arrive linked from day one. Each line is added like a store added by hand: it
 * starts verified, with its rules, and is refused when the name already exists in that country or
 * a rule is already in use. Every line is saved on its own, so one bad line never stops the rest.
 * A dry run checks every line the same way and saves nothing.
 */
@Service
public class StoreImportService {

    static final int MAX_LINES = 500;

    private final PlatformAdmins platformAdmins;
    private final StoreCatalogOps storeCatalogOps;
    private final TransactionTemplate eachLine;

    public StoreImportService(PlatformAdmins platformAdmins, StoreCatalogOps storeCatalogOps,
                              PlatformTransactionManager transactionManager) {
        this.platformAdmins = platformAdmins;
        this.storeCatalogOps = storeCatalogOps;
        this.eachLine = new TransactionTemplate(transactionManager);
        this.eachLine.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
    }

    public StoreImportResponse importStores(String text, boolean dryRun, User admin) {
        platformAdmins.requireAdmin(admin);
        List<Line> lines = parse(text);
        if (lines.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Add at least one store, one per line");
        }
        if (lines.size() > MAX_LINES) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "At most " + MAX_LINES + " stores at once");
        }
        Set<String> seen = new HashSet<>();
        Set<String> seenRules = new HashSet<>();
        List<StoreImportResponse.Row> rows = new ArrayList<>();
        int ready = 0;
        int skipped = 0;
        int invalid = 0;
        for (Line line : lines) {
            StoreImportResponse.Row.RowBuilder row = StoreImportResponse.Row.builder()
                    .line(line.number()).name(line.name()).country(line.country()).rules(line.rules());
            String key = key(line.name()) + "|" + countryKey(line.country());
            if (!line.name().isEmpty() && !seen.add(key)) {
                rows.add(row.status(StoreImportResponse.Status.DUPLICATE).message("Already earlier in the list").build());
                skipped++;
                continue;
            }
            String repeatedRule = line.rules().stream()
                    .filter(rule -> seenRules.contains(key(rule) + "|" + countryKey(line.country())))
                    .findFirst().orElse(null);
            if (repeatedRule != null) {
                rows.add(row.status(StoreImportResponse.Status.DUPLICATE)
                        .message("Rule \"" + repeatedRule + "\" is already used earlier in the list").build());
                skipped++;
                continue;
            }
            line.rules().forEach(rule -> seenRules.add(key(rule) + "|" + countryKey(line.country())));
            try {
                UUID id = eachLine.execute(status -> {
                    UUID created = storeCatalogOps.create(new StoreCatalogOps.NewStore(line.name(), line.acronym(),
                            line.country(), line.logoUrl(), line.color(), null, line.rules()), admin.getId()).store().getId();
                    if (dryRun) {
                        status.setRollbackOnly();
                    }
                    return created;
                });
                rows.add(row.status(dryRun ? StoreImportResponse.Status.READY : StoreImportResponse.Status.CREATED)
                        .storeId(dryRun ? null : id).build());
                ready++;
            } catch (ResponseStatusException ex) {
                if (ex.getStatusCode().value() == HttpStatus.CONFLICT.value()) {
                    rows.add(row.status(StoreImportResponse.Status.EXISTS).message(ex.getReason()).build());
                    skipped++;
                } else {
                    rows.add(row.status(StoreImportResponse.Status.INVALID).message(ex.getReason()).build());
                    invalid++;
                }
            } catch (RuntimeException ex) {
                rows.add(row.status(StoreImportResponse.Status.INVALID).message("Could not add this store").build());
                invalid++;
            }
        }
        return StoreImportResponse.builder().dryRun(dryRun).ready(ready).skipped(skipped).invalid(invalid).rows(rows).build();
    }

    record Line(int number, String name, String country, List<String> rules, String acronym, String color, String logoUrl) {}

    static List<Line> parse(String text) {
        List<Line> lines = new ArrayList<>();
        if (text == null) {
            return lines;
        }
        String[] raw = text.replace("\r\n", "\n").replace('\r', '\n').split("\n", -1);
        for (int i = 0; i < raw.length; i++) {
            String value = raw[i].replace("﻿", "").trim();
            if (value.isEmpty() || value.startsWith("#")) {
                continue;
            }
            List<String> cells = split(value);
            if (lines.isEmpty() && cells.get(0).trim().toLowerCase(Locale.ROOT).matches("(store )?name")) {
                continue;
            }
            lines.add(new Line(i + 1,
                    cell(cells, 0) == null ? "" : cell(cells, 0),
                    cell(cells, 1),
                    rules(cell(cells, 2)),
                    cell(cells, 3),
                    cell(cells, 4),
                    cell(cells, 5)));
        }
        return lines;
    }

    /** Tab, then semicolon, then comma; double quotes keep a separator inside a cell. */
    private static List<String> split(String line) {
        char separator = line.indexOf('\t') >= 0 ? '\t' : line.indexOf(';') >= 0 ? ';' : ',';
        List<String> cells = new ArrayList<>();
        StringBuilder cell = new StringBuilder();
        boolean quoted = false;
        for (int i = 0; i < line.length(); i++) {
            char c = line.charAt(i);
            if (c == '"') {
                if (quoted && i + 1 < line.length() && line.charAt(i + 1) == '"') {
                    cell.append('"');
                    i++;
                } else {
                    quoted = !quoted;
                }
            } else if (c == separator && !quoted) {
                cells.add(cell.toString());
                cell.setLength(0);
            } else {
                cell.append(c);
            }
        }
        cells.add(cell.toString());
        return cells;
    }

    private static String cell(List<String> cells, int index) {
        if (index >= cells.size()) {
            return null;
        }
        String value = cells.get(index).trim().replaceAll("\\s+", " ");
        return value.isEmpty() ? null : value;
    }

    private static List<String> rules(String cell) {
        if (cell == null) {
            return List.of();
        }
        return Arrays.stream(cell.split("\\|")).map(String::trim).filter(r -> !r.isEmpty()).distinct().toList();
    }

    private static String countryKey(String country) {
        return country == null ? "" : country.trim().toUpperCase(Locale.ROOT);
    }

    /** "Pingo Doce", "PINGO  DOCE" and "Pingo-Doce" are the same store. */
    private static String key(String name) {
        String plain = Normalizer.normalize(name, Normalizer.Form.NFD).replaceAll("\\p{M}+", "");
        return plain.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]+", " ").trim();
    }
}
