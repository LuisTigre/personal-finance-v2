package com.tigtech.persfinance.smartshop.application;

import com.tigtech.persfinance.smartshop.domain.Invoice;
import com.tigtech.persfinance.smartshop.domain.MerchantPattern;
import com.tigtech.persfinance.smartshop.domain.Store;
import com.tigtech.persfinance.smartshop.domain.StoreAlias;
import com.tigtech.persfinance.smartshop.infrastructure.InvoiceRepository;
import com.tigtech.persfinance.smartshop.infrastructure.StoreAliasRepository;
import com.tigtech.persfinance.shared.domain.Acronyms;
import com.tigtech.persfinance.shared.domain.BrandColors;
import com.tigtech.persfinance.shared.domain.LogoUrls;
import com.tigtech.persfinance.smartshop.infrastructure.StoreRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.text.Normalizer;
import java.util.Locale;
import java.util.Optional;
import java.util.UUID;

/**
 * Cleans a receipt merchant, matches it to a canonical store, and links the invoice.
 * Product aliases stay line-item mappings. Store names use store_aliases.
 */
@Service
@RequiredArgsConstructor
public class StoreMerchantLink {

    private static final int MERCHANT_MAX = 120;
    private static final int STORE_NAME_MAX = 255;

    private final StoreRepository storeRepository;
    private final StoreAliasRepository storeAliasRepository;
    private final InvoiceRepository invoiceRepository;
    private final com.tigtech.persfinance.smartshop.infrastructure.MerchantPatternRepository merchantPatternRepository;

    /** Clean name of the matched or newly created store. Blank input comes back blank. */
    @Transactional
    public String canonicalize(String merchantName) {
        return canonicalize(merchantName, null, null);
    }

    /**
     * @param acronym custom badge, max 5 letters. Null leaves the store's acronym unchanged.
     *                Blank clears it so the tile falls back to the first letter of the name.
     */
    @Transactional
    public String canonicalize(String merchantName, String acronym) {
        return canonicalize(merchantName, acronym, null);
    }

    /**
     * @param acronym custom badge, max 5 letters. Null leaves the store's acronym unchanged.
     *                Blank clears it so the tile falls back to the first letter of the name.
     * @param logoUrl http(s) image link. Null leaves the store logo unchanged. Blank clears it.
     */
    @Transactional
    public String canonicalize(String merchantName, String acronym, String logoUrl) {
        return canonicalize(merchantName, acronym, logoUrl, null, null);
    }

    /**
     * @param primaryColor tile background, #RRGGBB. Null or blank leaves it unchanged.
     * @param secondaryColor tile text, #RRGGBB. Null or blank leaves it unchanged.
     */
    @Transactional
    public String canonicalize(String merchantName, String acronym, String logoUrl, String primaryColor, String secondaryColor) {
        return canonicalize(merchantName, acronym, logoUrl, primaryColor, secondaryColor, false);
    }

    /**
     * @param admin true when the caller is a platform admin. A verified store's badge, colours and
     *              logo stay as they are for everyone else: sending the same values is fine, sending
     *              different ones is refused with 403.
     */
    @Transactional
    public String canonicalize(String merchantName, String acronym, String logoUrl, String primaryColor,
                               String secondaryColor, boolean admin) {
        return canonicalize(merchantName, acronym, logoUrl, primaryColor, secondaryColor, admin, null);
    }

    /**
     * @param country two-letter country of the payment's bank, if known. Rules and stores of
     *                that country are preferred, and a new store is created in it.
     */
    @Transactional
    public String canonicalize(String merchantName, String acronym, String logoUrl, String primaryColor,
                               String secondaryColor, boolean admin, String country) {
        if (merchantName == null || merchantName.isBlank()) {
            return merchantName == null ? null : "";
        }
        Store store = recognize(merchantName, country);
        if (store.isVerified() && !admin) {
            refuseChangesToVerified(store, acronym, logoUrl, primaryColor, secondaryColor);
            return label(store);
        }
        boolean changed = false;
        if (acronym != null) {
            store.setAcronym(Acronyms.normalize(acronym));
            changed = true;
        }
        if (logoUrl != null) {
            store.setLogoUrl(logoUrl(logoUrl));
            changed = true;
        }
        String primary = color(primaryColor);
        if (primary != null) {
            store.setPrimaryColor(primary);
            changed = true;
        }
        String secondary = color(secondaryColor);
        if (secondary != null) {
            store.setSecondaryColor(secondary);
            changed = true;
        }
        if (changed) {
            store.setUpdatedAt(java.time.Instant.now());
            storeRepository.save(store);
        }
        return label(store);
    }

    private static void refuseChangesToVerified(Store store, String acronym, String logoUrl,
                                                String primaryColor, String secondaryColor) {
        boolean differs = (acronym != null && !java.util.Objects.equals(Acronyms.normalize(acronym), store.getAcronym()))
                || (logoUrl != null && !java.util.Objects.equals(logoUrl(logoUrl), store.getLogoUrl()))
                || differentColor(color(primaryColor), store.getPrimaryColor())
                || differentColor(color(secondaryColor), store.getSecondaryColor());
        if (differs) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "This merchant is verified. Only an admin can change its badge, colours or logo.");
        }
    }

    private static boolean differentColor(String sent, String current) {
        return sent != null && !sent.equalsIgnoreCase(current == null ? "" : current);
    }

    /** Store a transaction is linked to through its invoice, if any. */
    @Transactional(readOnly = true)
    public Optional<Store> linkedStore(UUID transactionId) {
        if (transactionId == null) {
            return Optional.empty();
        }
        return invoiceRepository.findFirstByTransactionId(transactionId).map(Invoice::getStore);
    }

    private static String logoUrl(String raw) {
        try {
            return LogoUrls.normalize(raw);
        } catch (IllegalArgumentException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, ex.getMessage());
        }
    }

    private static String color(String raw) {
        try {
            return BrandColors.normalize(raw);
        } catch (IllegalArgumentException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, ex.getMessage());
        }
    }

    @Transactional
    public void associate(UUID environmentId, UUID transactionId, String merchantName) {
        associate(environmentId, transactionId, merchantName, null);
    }

    @Transactional
    public void associate(UUID environmentId, UUID transactionId, String merchantName, String country) {
        if (environmentId == null || transactionId == null || merchantName == null || merchantName.isBlank()) {
            return;
        }
        Store store = recognize(merchantName, country);
        Invoice invoice = invoiceRepository.findFirstByTransactionId(transactionId)
                .orElseGet(() -> Invoice.builder()
                        .environmentId(environmentId)
                        .transactionId(transactionId)
                        .build());
        invoice.setStore(store);
        invoiceRepository.save(invoice);
    }

    /**
     * The store a payment can be linked to the moment it arrives: one an admin vouches for, by a
     * rule or by verifying the store. Stores and spellings any user created are left out, so one
     * user's rename never renames another user's payments. Creates nothing.
     */
    @Transactional(readOnly = true)
    public Optional<Store> trusted(String merchantName, String country) {
        if (merchantName == null || merchantName.isBlank()) {
            return Optional.empty();
        }
        String raw = clip(merchantName.trim(), STORE_NAME_MAX);
        String code = countryCode(country);
        Optional<Store> byRule = patternMatch(raw, code);
        if (byRule.isPresent()) {
            return byRule;
        }
        return preview(raw, code).filter(Store::isVerified);
    }

    /** Links a payment to a store already found, e.g. by {@link #trusted}. */
    @Transactional
    public void link(UUID environmentId, UUID transactionId, Store store) {
        if (environmentId == null || transactionId == null || store == null) {
            return;
        }
        Invoice invoice = invoiceRepository.findFirstByTransactionId(transactionId)
                .orElseGet(() -> Invoice.builder()
                        .environmentId(environmentId)
                        .transactionId(transactionId)
                        .build());
        invoice.setStore(store);
        invoiceRepository.save(invoice);
    }

    /** A free external id for a new store with this name, e.g. "pingo-doce" or "pingo-doce-2". */
    @Transactional(readOnly = true)
    public String newExternalId(String name) {
        return uniqueExternalId(slug(name));
    }

    /** The name payments linked to this store show. */
    public static String labelOf(Store store) {
        return label(store);
    }

    /** The store this merchant text resolves to, without creating one. Admins use it to test rules. */
    @Transactional(readOnly = true)
    public Optional<Store> preview(String merchantName, String country) {
        if (merchantName == null || merchantName.isBlank()) {
            return Optional.empty();
        }
        String raw = clip(merchantName.trim(), STORE_NAME_MAX);
        String extracted = StoreNameMatch.clean(raw);
        String cleaned = extracted.isEmpty() ? raw : extracted;
        String display = clip(StoreNameMatch.displayForm(cleaned), STORE_NAME_MAX);
        String code = countryCode(country);
        return patternMatch(raw, code)
                .or(() -> exact(raw))
                .or(() -> exact(cleaned))
                .or(() -> exact(display))
                .or(() -> tokenMatch(cleaned, code));
    }

    /**
     * Order: admin rules on the text as the bank sent it, then the exact name or a known
     * alias, then a store name inside the cleaned text, and only then a new store.
     */
    private Store recognize(String merchantName, String country) {
        String raw = clip(merchantName.trim(), STORE_NAME_MAX);
        String extracted = StoreNameMatch.clean(raw);
        String cleaned = extracted.isEmpty() ? raw : extracted;
        String display = clip(StoreNameMatch.displayForm(cleaned), STORE_NAME_MAX);
        String code = countryCode(country);
        Store store = patternMatch(raw, code)
                .or(() -> exact(cleaned))
                .or(() -> exact(display))
                .or(() -> exact(raw))
                .or(() -> tokenMatch(cleaned, code))
                .orElseGet(() -> create(display, code));
        rememberAlias(store, raw);
        if (!cleaned.equalsIgnoreCase(raw)) {
            rememberAlias(store, clip(cleaned, STORE_NAME_MAX));
        }
        return store;
    }

    private Optional<Store> exact(String name) {
        if (name == null || name.isBlank()) {
            return Optional.empty();
        }
        Optional<Store> byName = storeRepository.findFirstByFullNameIgnoreCase(name.trim());
        if (byName.isPresent()) {
            return byName;
        }
        return storeAliasRepository.findFirstByRawNameIgnoreCase(name.trim()).map(StoreAlias::getStore);
    }

    /**
     * Admin rules: the rule's words at the start of the merchant text or as whole words in it.
     * Rules for the payment's country come first, then longer rules, then higher priority.
     */
    private Optional<Store> patternMatch(String raw, String country) {
        String hay = StoreNameMatch.normalize(raw);
        if (hay.isEmpty()) {
            return Optional.empty();
        }
        MerchantPattern best = null;
        int bestScore = -1;
        for (MerchantPattern rule : merchantPatternRepository.findAll()) {
            if (rule.getCountry() != null && country != null && !rule.getCountry().equalsIgnoreCase(country)) {
                continue;
            }
            String needle = StoreNameMatch.normalize(rule.getPattern());
            if (needle.isEmpty() || !(hay.equals(needle) || hay.startsWith(needle + " ") || (" " + hay + " ").contains(" " + needle + " "))) {
                continue;
            }
            boolean countryMatch = rule.getCountry() != null && rule.getCountry().equalsIgnoreCase(country);
            int score = (countryMatch ? 1_000_000 : 0) + needle.length() * 1_000 + Math.max(0, Math.min(999, rule.getPriority()));
            if (score > bestScore) {
                best = rule;
                bestScore = score;
            }
        }
        return Optional.ofNullable(best).map(MerchantPattern::getStore);
    }

    private Optional<Store> tokenMatch(String cleaned, String country) {
        Store best = null;
        int bestLength = 0;
        for (Store store : storeRepository.findAll()) {
            if (StoreNameMatch.mentions(cleaned, store.getFullName())) {
                int length = StoreNameMatch.normalize(store.getFullName()).length();
                boolean betterCountry = best != null && length == bestLength && country != null
                        && country.equalsIgnoreCase(store.getCountry()) && !country.equalsIgnoreCase(best.getCountry());
                if (length > bestLength || betterCountry) {
                    best = store;
                    bestLength = length;
                }
            }
        }
        for (StoreAlias alias : storeAliasRepository.findAll()) {
            String needle = StoreNameMatch.normalize(alias.getRawName());
            if (needle.contains(" ") || needle.length() < 4) {
                continue;
            }
            if (StoreNameMatch.mentions(cleaned, alias.getRawName()) && needle.length() > bestLength) {
                best = alias.getStore();
                bestLength = needle.length();
            }
        }
        return Optional.ofNullable(best);
    }

    private Store create(String displayName, String country) {
        return storeRepository.save(Store.builder()
                .externalId(uniqueExternalId(slug(displayName)))
                .fullName(displayName)
                .acronym(Acronyms.fromName(displayName))
                .country(country)
                .build());
    }

    private static String countryCode(String country) {
        if (country == null) {
            return null;
        }
        String code = country.trim().toUpperCase(Locale.ROOT);
        return code.matches("[A-Z]{2}") ? code : null;
    }

    private void rememberAlias(Store store, String raw) {
        if (raw == null || raw.isBlank()) {
            return;
        }
        String alias = clip(raw.trim(), STORE_NAME_MAX);
        if (storeAliasRepository.findFirstByRawNameIgnoreCase(alias).isPresent()) {
            return;
        }
        if (store.getFullName() != null && store.getFullName().equalsIgnoreCase(alias)) {
            return;
        }
        storeAliasRepository.save(StoreAlias.builder().store(store).rawName(alias).build());
    }

    private static String label(Store store) {
        String name = store.getFullName() == null ? "" : store.getFullName().trim();
        return clip(name, MERCHANT_MAX);
    }

    private static String clip(String value, int max) {
        return value.length() <= max ? value : value.substring(0, max);
    }

    private String uniqueExternalId(String base) {
        String candidate = base;
        int suffix = 2;
        while (storeRepository.findByExternalId(candidate).isPresent()) {
            String tail = "-" + suffix;
            candidate = base.substring(0, Math.min(base.length(), 64 - tail.length())) + tail;
            suffix++;
        }
        return candidate;
    }

    static String slug(String name) {
        String normalized = Normalizer.normalize(name, Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "")
                .toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9]+", "-")
                .replaceAll("^-|-$", "");
        if (normalized.isEmpty()) {
            normalized = "store";
        }
        return normalized.length() > 60 ? normalized.substring(0, 60).replaceAll("-$", "") : normalized;
    }

}
