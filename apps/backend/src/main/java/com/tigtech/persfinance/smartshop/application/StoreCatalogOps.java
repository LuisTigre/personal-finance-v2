package com.tigtech.persfinance.smartshop.application;

import com.tigtech.persfinance.smartshop.domain.MerchantPattern;
import com.tigtech.persfinance.smartshop.domain.Store;
import com.tigtech.persfinance.smartshop.domain.StoreAlias;
import com.tigtech.persfinance.smartshop.infrastructure.InvoiceRepository;
import com.tigtech.persfinance.smartshop.infrastructure.MerchantPatternRepository;
import com.tigtech.persfinance.smartshop.infrastructure.StoreAliasRepository;
import com.tigtech.persfinance.smartshop.infrastructure.StoreRepository;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.*;

/**
 * Catalogue upkeep the admin page needs: find stores, keep the rules that map bank text to a
 * store, and fold a duplicate store into the right one. Callers check the admin role.
 */
@Service
@RequiredArgsConstructor
public class StoreCatalogOps {

    private static final int PATTERN_MAX = 120;

    private final StoreRepository storeRepository;
    private final StoreAliasRepository storeAliasRepository;
    private final MerchantPatternRepository merchantPatternRepository;
    private final InvoiceRepository invoiceRepository;
    private final StoreMerchantLink storeMerchantLink;

    @PersistenceContext
    private EntityManager entityManager;

    /** A store with how many payments use it, the bank spellings that point at it, and its rules. */
    public record StoreDetail(Store store, long payments, List<String> aliases, List<MerchantPattern> patterns) {}

    /** What a merchant text would become: an existing store, or the name of a new one. */
    public record Preview(String text, String cleaned, Store store, String newStoreName) {}

    @Transactional(readOnly = true)
    public List<StoreDetail> search(String query) {
        return search(query, null);
    }

    /** New store fields from an admin. Rules are optional; country null means every country. */
    public record NewStore(String fullName, String acronym, String country, String logoUrl,
                           String primaryColor, String secondaryColor, List<String> patterns) {}

    /**
     * An admin adds a store before any payment uses it, e.g. the best-known shops of a country.
     * It starts verified, so payments that match it or its rules arrive linked to it.
     */
    @Transactional
    public StoreDetail create(NewStore request, UUID adminId) {
        if (request == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Store details are required");
        }
        String name = request.fullName() == null ? "" : request.fullName().trim().replaceAll("\\s+", " ");
        if (name.isEmpty() || name.length() > 120) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Name must be 1 to 120 characters");
        }
        String country = countryOrNull(request.country());
        String normalized = StoreNameMatch.normalize(name);
        for (Store other : storeRepository.findAll()) {
            if (StoreNameMatch.normalize(other.getFullName()).equals(normalized)
                    && Objects.equals(other.getCountry(), country)) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "A store with this name already exists" + (country == null ? "" : " in " + country));
            }
        }
        Store store;
        try {
            java.time.Instant now = java.time.Instant.now();
            store = Store.builder()
                    .externalId(storeMerchantLink.newExternalId(name))
                    .fullName(name)
                    .acronym(request.acronym() == null || request.acronym().isBlank()
                            ? com.tigtech.persfinance.shared.domain.Acronyms.fromName(name)
                            : com.tigtech.persfinance.shared.domain.Acronyms.normalize(request.acronym()))
                    .country(country)
                    .logoUrl(request.logoUrl() == null || request.logoUrl().isBlank() ? null
                            : com.tigtech.persfinance.shared.domain.LogoUrls.normalize(request.logoUrl()))
                    .primaryColor(com.tigtech.persfinance.shared.domain.BrandColors.normalize(request.primaryColor()))
                    .secondaryColor(com.tigtech.persfinance.shared.domain.BrandColors.normalize(request.secondaryColor()))
                    .verified(true)
                    .verifiedBy(adminId)
                    .verifiedAt(now)
                    .updatedAt(now)
                    .build();
        } catch (IllegalArgumentException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, ex.getMessage());
        }
        store = storeRepository.save(store);
        if (request.patterns() != null) {
            for (String rule : request.patterns()) {
                if (rule != null && !rule.isBlank()) {
                    addPattern(store.getId(), rule, country, 0, adminId);
                }
            }
        }
        return detail(store.getId());
    }

    private static String countryOrNull(String country) {
        if (country == null || country.isBlank()) {
            return null;
        }
        String code = country.trim().toUpperCase(Locale.ROOT);
        if (!code.matches("[A-Z]{2}")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Country must be a two-letter code, e.g. PT");
        }
        return code;
    }

    /** Stores in one country only, when country is given; "-" lists stores with no country. */
    @Transactional(readOnly = true)
    public List<StoreDetail> search(String query, String country) {
        Map<UUID, Long> usage = usage();
        Map<UUID, List<String>> aliases = new HashMap<>();
        for (StoreAlias alias : storeAliasRepository.findAll()) {
            aliases.computeIfAbsent(alias.getStore().getId(), id -> new ArrayList<>()).add(alias.getRawName());
        }
        Map<UUID, List<MerchantPattern>> patterns = new HashMap<>();
        for (MerchantPattern rule : merchantPatternRepository.findAll()) {
            patterns.computeIfAbsent(rule.getStore().getId(), id -> new ArrayList<>()).add(rule);
        }
        String needle = query == null ? "" : StoreNameMatch.normalize(query);
        List<StoreDetail> found = new ArrayList<>();
        for (Store store : storeRepository.findAll()) {
            List<String> storeAliases = aliases.getOrDefault(store.getId(), List.of());
            boolean matches = needle.isEmpty()
                    || StoreNameMatch.normalize(store.getFullName()).contains(needle)
                    || storeAliases.stream().anyMatch(a -> StoreNameMatch.normalize(a).contains(needle))
                    || patterns.getOrDefault(store.getId(), List.of()).stream()
                        .anyMatch(p -> StoreNameMatch.normalize(p.getPattern()).contains(needle));
            if (matches && country != null && !country.isBlank()) {
                matches = "-".equals(country.trim())
                        ? store.getCountry() == null
                        : country.trim().equalsIgnoreCase(store.getCountry());
            }
            if (matches) {
                found.add(new StoreDetail(store, usage.getOrDefault(store.getId(), 0L),
                        sorted(storeAliases), sortedRules(patterns.getOrDefault(store.getId(), List.of()))));
            }
        }
        found.sort(Comparator.comparingLong(StoreDetail::payments).reversed()
                .thenComparing(d -> d.store().getFullName() == null ? "" : d.store().getFullName(), String.CASE_INSENSITIVE_ORDER));
        return found.size() > 50 ? new ArrayList<>(found.subList(0, 50)) : found;
    }

    /** Countries that have stores, with how many: [code or null, count]. */
    @Transactional(readOnly = true)
    public Map<String, Long> countries() {
        Map<String, Long> counts = new TreeMap<>(Comparator.nullsLast(Comparator.naturalOrder()));
        for (Store store : storeRepository.findAll()) {
            counts.merge(store.getCountry(), 1L, Long::sum);
        }
        return counts;
    }

    @Transactional(readOnly = true)
    public StoreDetail detail(UUID storeId) {
        Store store = find(storeId);
        List<String> aliases = storeAliasRepository.findAllByStoreIdOrderByRawNameAsc(storeId).stream()
                .map(StoreAlias::getRawName).toList();
        return new StoreDetail(store, usage().getOrDefault(storeId, 0L), aliases,
                merchantPatternRepository.findAllByStoreIdOrderByPatternAsc(storeId));
    }

    @Transactional
    public MerchantPattern addPattern(UUID storeId, String pattern, String country, Integer priority, UUID adminId) {
        Store store = find(storeId);
        String text = pattern == null ? "" : pattern.trim().replaceAll("\\s+", " ");
        if (StoreNameMatch.normalize(text).length() < 2 || text.length() > PATTERN_MAX) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A rule needs 2 to 120 characters");
        }
        String code = country == null || country.isBlank() ? null : country.trim().toUpperCase(Locale.ROOT);
        if (code != null && !code.matches("[A-Z]{2}")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Country must be a two-letter code, e.g. PL");
        }
        String normalized = StoreNameMatch.normalize(text);
        for (MerchantPattern rule : merchantPatternRepository.findAll()) {
            if (StoreNameMatch.normalize(rule.getPattern()).equals(normalized) && Objects.equals(rule.getCountry(), code)) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "This rule already exists for " + rule.getStore().getFullName());
            }
        }
        return merchantPatternRepository.save(MerchantPattern.builder()
                .store(store)
                .pattern(text)
                .country(code)
                .priority(priority == null ? 0 : Math.max(0, Math.min(999, priority)))
                .createdBy(adminId)
                .build());
    }

    @Transactional
    public void deletePattern(UUID patternId) {
        MerchantPattern rule = merchantPatternRepository.findById(patternId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Rule not found"));
        merchantPatternRepository.delete(rule);
    }

    @Transactional(readOnly = true)
    public Preview preview(String text, String country) {
        if (text == null || text.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Text is required");
        }
        String raw = text.trim();
        String cleaned = StoreNameMatch.clean(raw);
        Store store = storeMerchantLink.preview(raw, country).orElse(null);
        String newName = store != null ? null : StoreNameMatch.displayForm(cleaned.isEmpty() ? raw : cleaned);
        return new Preview(raw, cleaned, store, newName);
    }

    /**
     * Folds {@code sourceId} into {@code targetId}: its spellings, rules, receipts, product
     * mappings and prices move over, open reports follow, payments showing the old name show the
     * new one, and the old store is removed. A payment keeps its old name only when the new one
     * would clash with an identical payment already recorded.
     */
    @Transactional
    public Store merge(UUID sourceId, UUID targetId) {
        if (sourceId == null || targetId == null || sourceId.equals(targetId)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Pick a different store to merge into");
        }
        Store source = find(sourceId);
        Store target = find(targetId);
        String sourceName = source.getFullName() == null ? "" : source.getFullName().trim();
        String targetName = target.getFullName() == null ? "" : target.getFullName().trim();
        entityManager.flush();

        run("DELETE FROM product_aliases WHERE store_id = :s AND EXISTS (SELECT 1 FROM product_aliases t "
                + "WHERE t.store_id = :t AND t.raw_receipt_text = product_aliases.raw_receipt_text)", sourceId, targetId);
        run("UPDATE product_aliases SET store_id = :t WHERE store_id = :s", sourceId, targetId);
        run("DELETE FROM store_catalog_prices WHERE store_id = :s AND EXISTS (SELECT 1 FROM store_catalog_prices t "
                + "WHERE t.store_id = :t AND t.catalog_item_id = store_catalog_prices.catalog_item_id)", sourceId, targetId);
        run("UPDATE store_catalog_prices SET store_id = :t WHERE store_id = :s", sourceId, targetId);
        run("UPDATE store_aliases SET store_id = :t WHERE store_id = :s", sourceId, targetId);
        run("UPDATE merchant_patterns SET store_id = :t WHERE store_id = :s", sourceId, targetId);
        run("UPDATE catalog_reports SET target_id = :t WHERE target_type = 'STORE' AND target_id = :s", sourceId, targetId);

        if (!sourceName.isEmpty() && !targetName.equalsIgnoreCase(sourceName)) {
            // Payments linked to the old store and still showing its name take the new name,
            // unless an identical payment with the new name already exists.
            entityManager.createNativeQuery("""
                    UPDATE transactions SET merchant = :newName
                    WHERE parent_id IS NULL
                      AND LOWER(TRIM(merchant)) = LOWER(:oldName)
                      AND id IN (SELECT i.transaction_id FROM invoices i WHERE i.store_id = :s)
                      AND NOT EXISTS (
                          SELECT 1 FROM transactions o
                          WHERE o.parent_id IS NULL AND o.id <> transactions.id
                            AND o.environment_id = transactions.environment_id
                            AND o.account_id = transactions.account_id
                            AND o.type = transactions.type
                            AND o.amount = transactions.amount
                            AND o.transaction_date = transactions.transaction_date
                            AND LOWER(TRIM(o.merchant)) = LOWER(:newName))
                    """)
                    .setParameter("newName", targetName)
                    .setParameter("oldName", sourceName)
                    .setParameter("s", sourceId)
                    .executeUpdate();
            entityManager.createNativeQuery("""
                    UPDATE transactions SET merchant = :newName
                    WHERE parent_id IN (SELECT i.transaction_id FROM invoices i WHERE i.store_id = :s)
                      AND LOWER(TRIM(merchant)) = LOWER(:oldName)
                    """)
                    .setParameter("newName", targetName)
                    .setParameter("oldName", sourceName)
                    .setParameter("s", sourceId)
                    .executeUpdate();
        }
        run("UPDATE invoices SET store_id = :t WHERE store_id = :s", sourceId, targetId);

        if (!sourceName.isEmpty() && !targetName.equalsIgnoreCase(sourceName)) {
            entityManager.createNativeQuery("""
                    INSERT INTO store_aliases (id, store_id, raw_name)
                    SELECT :id, :t, :name WHERE NOT EXISTS (
                        SELECT 1 FROM store_aliases WHERE LOWER(raw_name) = LOWER(:name))
                    """)
                    .setParameter("id", UUID.randomUUID())
                    .setParameter("t", targetId)
                    .setParameter("name", sourceName.length() > 255 ? sourceName.substring(0, 255) : sourceName)
                    .executeUpdate();
        }
        entityManager.createNativeQuery("DELETE FROM stores WHERE id = :s").setParameter("s", sourceId).executeUpdate();
        entityManager.clear();
        if (target.getCountry() == null && source.getCountry() != null) {
            entityManager.createNativeQuery("UPDATE stores SET country = :c WHERE id = :t")
                    .setParameter("c", source.getCountry()).setParameter("t", targetId).executeUpdate();
        }
        entityManager.createNativeQuery("UPDATE stores SET updated_at = CURRENT_TIMESTAMP WHERE id = :t")
                .setParameter("t", targetId).executeUpdate();
        return find(targetId);
    }

    private void run(String sql, UUID sourceId, UUID targetId) {
        jakarta.persistence.Query query = entityManager.createNativeQuery(sql);
        query.setParameter("s", sourceId);
        if (sql.contains(":t")) {
            query.setParameter("t", targetId);
        }
        query.executeUpdate();
    }

    private Store find(UUID storeId) {
        return storeRepository.findById(storeId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Store not found"));
    }

    private Map<UUID, Long> usage() {
        Map<UUID, Long> usage = new HashMap<>();
        for (Object[] row : invoiceRepository.countByStore()) {
            usage.put((UUID) row[0], ((Number) row[1]).longValue());
        }
        return usage;
    }

    private static List<String> sorted(List<String> values) {
        List<String> copy = new ArrayList<>(values);
        copy.sort(String.CASE_INSENSITIVE_ORDER);
        return copy;
    }

    private static List<MerchantPattern> sortedRules(List<MerchantPattern> rules) {
        List<MerchantPattern> copy = new ArrayList<>(rules);
        copy.sort(Comparator.comparing(MerchantPattern::getPattern, String.CASE_INSENSITIVE_ORDER));
        return copy;
    }
}
