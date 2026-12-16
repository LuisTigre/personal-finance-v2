package com.tigtech.persfinance.catalog.application;

import com.tigtech.persfinance.catalog.api.ProductAdminResponse;
import com.tigtech.persfinance.catalog.api.ProductItemRequest;
import com.tigtech.persfinance.catalog.api.ProductRequest;
import com.tigtech.persfinance.catalog.api.ReceiptTextLinkResponse;
import com.tigtech.persfinance.catalog.api.ReceiptTextRequest;
import com.tigtech.persfinance.catalog.api.UnlinkedReceiptTextResponse;
import com.tigtech.persfinance.identity.application.PlatformAdmins;
import com.tigtech.persfinance.identity.domain.User;
import com.tigtech.persfinance.shared.domain.Acronyms;
import com.tigtech.persfinance.shared.domain.BrandColors;
import com.tigtech.persfinance.shared.domain.LogoUrls;
import com.tigtech.persfinance.smartshop.domain.BaseUnit;
import com.tigtech.persfinance.smartshop.domain.CanonicalProduct;
import com.tigtech.persfinance.smartshop.domain.CatalogItem;
import com.tigtech.persfinance.smartshop.domain.ProductAlias;
import com.tigtech.persfinance.smartshop.domain.Store;
import com.tigtech.persfinance.smartshop.infrastructure.CanonicalProductRepository;
import com.tigtech.persfinance.smartshop.infrastructure.CatalogItemRepository;
import com.tigtech.persfinance.smartshop.infrastructure.InvoiceItemRepository;
import com.tigtech.persfinance.smartshop.infrastructure.ProductAliasRepository;
import com.tigtech.persfinance.smartshop.infrastructure.StoreRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.text.Normalizer;
import java.util.*;

/**
 * Admins keep the shared product catalogue: canonical products (Milk), their items (Mlekovita
 * 1 L) and how each store prints an item on receipts. Nothing here is deleted except receipt
 * texts, so no receipt line or price loses its product.
 */
@Service
@RequiredArgsConstructor
public class CatalogProductService {

    private final PlatformAdmins platformAdmins;
    private final CanonicalProductRepository productRepository;
    private final CatalogItemRepository itemRepository;
    private final ProductAliasRepository aliasRepository;
    private final InvoiceItemRepository invoiceItemRepository;
    private final StoreRepository storeRepository;
    private final ReceiptProductLinker receiptProductLinker;

    @Transactional(readOnly = true)
    public List<ProductAdminResponse> list(String query, String country, User admin) {
        platformAdmins.requireAdmin(admin);
        String needle = fold(query);
        String code = country == null ? "" : country.trim().toUpperCase(Locale.ROOT);
        List<CanonicalProduct> products = productRepository.findAll();
        Map<UUID, List<CatalogItem>> items = itemsOf(products);
        Map<UUID, List<ProductAlias>> texts = textsOf(items);
        Map<UUID, Long> purchases = purchases();
        return products.stream()
                .filter(p -> code.isEmpty() || ("-".equals(code) ? p.getCountry() == null : code.equals(p.getCountry())))
                .filter(p -> needle.isEmpty() || matches(p, items.getOrDefault(p.getId(), List.of()),
                        texts, needle))
                .sorted(Comparator.comparing(CanonicalProduct::getFullName, String.CASE_INSENSITIVE_ORDER))
                .map(p -> response(p, items.getOrDefault(p.getId(), List.of()), texts, purchases))
                .toList();
    }

    @Transactional
    public ProductAdminResponse create(ProductRequest request, User admin) {
        platformAdmins.requireAdmin(admin);
        if (request == null) {
            throw bad("Product details are required");
        }
        String name = text(request.getFullName(), 120, "Name");
        String country = country(request.getCountry());
        BaseUnit unit = unit(request.getBaseUnit());
        if (unit == null) {
            throw bad("Unit is required: KG, L or UNIT");
        }
        refuseDuplicate(null, name, country);
        CanonicalProduct product = CanonicalProduct.builder()
                .externalId(externalId(name + (country == null ? "" : " " + country)))
                .fullName(name)
                .country(country)
                .baseUnit(unit)
                .essential(Boolean.TRUE.equals(request.getEssential()))
                .build();
        applyLook(product, request);
        return single(productRepository.save(product));
    }

    @Transactional
    public ProductAdminResponse update(UUID productId, ProductRequest request, User admin) {
        platformAdmins.requireAdmin(admin);
        CanonicalProduct product = product(productId);
        if (request == null) {
            return single(product);
        }
        String name = request.getFullName() == null ? product.getFullName() : text(request.getFullName(), 120, "Name");
        String country = request.getCountry() == null ? product.getCountry() : country(request.getCountry());
        refuseDuplicate(product.getId(), name, country);
        product.setFullName(name);
        product.setCountry(country);
        BaseUnit unit = unit(request.getBaseUnit());
        if (unit != null) {
            product.setBaseUnit(unit);
        }
        if (request.getEssential() != null) {
            product.setEssential(request.getEssential());
        }
        applyLook(product, request);
        return single(productRepository.save(product));
    }

    @Transactional
    public ProductAdminResponse addItem(UUID productId, ProductItemRequest request, User admin) {
        platformAdmins.requireAdmin(admin);
        CanonicalProduct product = product(productId);
        if (request == null) {
            throw bad("Item details are required");
        }
        CatalogItem item = CatalogItem.builder().canonicalProduct(product).build();
        applyItem(item, request, true);
        refuseDuplicateItem(product, item);
        itemRepository.save(item);
        return single(product);
    }

    @Transactional
    public ProductAdminResponse updateItem(UUID itemId, ProductItemRequest request, User admin) {
        platformAdmins.requireAdmin(admin);
        CatalogItem item = item(itemId);
        if (request != null) {
            applyItem(item, request, false);
            refuseDuplicateItem(item.getCanonicalProduct(), item);
            itemRepository.save(item);
        }
        return single(item.getCanonicalProduct());
    }

    @Transactional
    public ProductAdminResponse addReceiptText(UUID itemId, ReceiptTextRequest request, User admin) {
        platformAdmins.requireAdmin(admin);
        CatalogItem item = item(itemId);
        if (request == null || request.getStoreId() == null) {
            throw bad("Pick the store whose receipts print this text");
        }
        Store store = storeRepository.findById(request.getStoreId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Store not found"));
        String text = ReceiptProductLinker.normalize(text(request.getText(), 512, "Receipt text"));
        // A text already seen on receipts but not linked yet is linked now, not added twice.
        ProductAlias alias = aliasRepository.findFirstByStore_IdAndRawReceiptTextIgnoreCase(store.getId(), text)
                .orElseGet(() -> ProductAlias.builder().store(store).rawReceiptText(text).build());
        if (alias.getCatalogItem() != null) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "This store's receipt text already points at " + label(alias.getCatalogItem()));
        }
        linkText(alias, item);
        return single(item.getCanonicalProduct());
    }

    @Transactional
    public void deleteReceiptText(UUID aliasId, User admin) {
        platformAdmins.requireAdmin(admin);
        ProductAlias alias = alias(aliasId);
        // Purchases linked through this text are no longer this product's.
        receiptProductLinker.unlinkPast(alias);
        aliasRepository.delete(alias);
    }

    /** Receipt texts seen on receipts that no admin linked to a product yet, most seen first. */
    @Transactional(readOnly = true)
    public List<UnlinkedReceiptTextResponse> unlinkedTexts(String query, String country, User admin) {
        platformAdmins.requireAdmin(admin);
        String needle = query == null || query.isBlank() ? null : "%" + query.trim().toUpperCase(Locale.ROOT) + "%";
        String code = country == null || country.isBlank() ? null : country(country);
        return aliasRepository.findUnlinked(needle, code, org.springframework.data.domain.PageRequest.of(0, 100)).stream()
                .map(alias -> UnlinkedReceiptTextResponse.builder()
                        .id(alias.getId())
                        .storeId(alias.getStore().getId())
                        .storeName(alias.getStore().getFullName())
                        .storeCountry(alias.getStore().getCountry())
                        .text(alias.getRawReceiptText())
                        .seen(alias.getSeenCount())
                        .lastSeenAt(alias.getLastSeenAt())
                        .build())
                .toList();
    }

    /** Links a receipt text to a product item, and the purchases already made with it. */
    @Transactional
    public ReceiptTextLinkResponse linkReceiptText(UUID aliasId, UUID itemId, User admin) {
        platformAdmins.requireAdmin(admin);
        ProductAlias alias = alias(aliasId);
        if (itemId == null) {
            throw bad("Pick the product this text is");
        }
        CatalogItem item = item(itemId);
        if (alias.getCatalogItem() != null) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "This receipt text already points at " + label(alias.getCatalogItem()));
        }
        int linked = linkText(alias, item);
        return ReceiptTextLinkResponse.builder()
                .product(single(item.getCanonicalProduct()))
                .purchasesLinked(linked)
                .build();
    }

    /** Sets a receipt text aside as not a product (a bag, a deposit), so it leaves the list. */
    @Transactional
    public void setAsideReceiptText(UUID aliasId, User admin) {
        platformAdmins.requireAdmin(admin);
        ProductAlias alias = alias(aliasId);
        if (alias.getCatalogItem() != null) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This receipt text points at a product");
        }
        alias.setNeedsReview(false);
        aliasRepository.save(alias);
    }

    private int linkText(ProductAlias alias, CatalogItem item) {
        alias.setCatalogItem(item);
        alias.setNeedsReview(false);
        ProductAlias saved = aliasRepository.saveAndFlush(alias);
        return receiptProductLinker.linkPast(saved);
    }

    private ProductAlias alias(UUID id) {
        return aliasRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Receipt text not found"));
    }

    private ProductAdminResponse single(CanonicalProduct product) {
        Map<UUID, List<CatalogItem>> items = itemsOf(List.of(product));
        return response(product, items.getOrDefault(product.getId(), List.of()), textsOf(items), purchases());
    }

    private Map<UUID, List<CatalogItem>> itemsOf(Collection<CanonicalProduct> products) {
        Map<UUID, List<CatalogItem>> items = new HashMap<>();
        if (products.isEmpty()) {
            return items;
        }
        List<UUID> ids = products.stream().map(CanonicalProduct::getId).toList();
        for (CatalogItem item : itemRepository.findAllByCanonicalProduct_IdIn(ids)) {
            items.computeIfAbsent(item.getCanonicalProduct().getId(), id -> new ArrayList<>()).add(item);
        }
        return items;
    }

    private Map<UUID, List<ProductAlias>> textsOf(Map<UUID, List<CatalogItem>> items) {
        List<UUID> itemIds = items.values().stream().flatMap(List::stream).map(CatalogItem::getId).toList();
        Map<UUID, List<ProductAlias>> texts = new HashMap<>();
        if (itemIds.isEmpty()) {
            return texts;
        }
        for (ProductAlias alias : aliasRepository.findAllByCatalogItem_IdIn(itemIds)) {
            texts.computeIfAbsent(alias.getCatalogItem().getId(), id -> new ArrayList<>()).add(alias);
        }
        return texts;
    }

    private Map<UUID, Long> purchases() {
        Map<UUID, Long> counts = new HashMap<>();
        for (Object[] row : invoiceItemRepository.countByCatalogItem()) {
            counts.put((UUID) row[0], ((Number) row[1]).longValue());
        }
        return counts;
    }

    private static boolean matches(CanonicalProduct product, List<CatalogItem> items,
                                   Map<UUID, List<ProductAlias>> texts, String needle) {
        if (fold(product.getFullName()).contains(needle)) {
            return true;
        }
        for (CatalogItem item : items) {
            if (fold(item.getBrand()).contains(needle) || fold(item.getBarcode()).contains(needle)) {
                return true;
            }
            for (ProductAlias alias : texts.getOrDefault(item.getId(), List.of())) {
                if (fold(alias.getRawReceiptText()).contains(needle)) {
                    return true;
                }
            }
        }
        return false;
    }

    private static ProductAdminResponse response(CanonicalProduct product, List<CatalogItem> items,
                                                 Map<UUID, List<ProductAlias>> texts, Map<UUID, Long> purchases) {
        List<ProductAdminResponse.Item> rows = items.stream()
                .sorted(Comparator.comparing((CatalogItem item) -> label(item), String.CASE_INSENSITIVE_ORDER))
                .map(item -> ProductAdminResponse.Item.builder()
                        .id(item.getId())
                        .brand(item.getBrand())
                        .packageSize(item.getPackageSize())
                        .acronym(item.getAcronym())
                        .barcode(item.getBarcode())
                        .purchases(purchases.getOrDefault(item.getId(), 0L))
                        .receiptTexts(texts.getOrDefault(item.getId(), List.of()).stream()
                                .sorted(Comparator.comparing(ProductAlias::getRawReceiptText, String.CASE_INSENSITIVE_ORDER))
                                .map(alias -> ProductAdminResponse.ReceiptText.builder()
                                        .id(alias.getId())
                                        .storeId(alias.getStore().getId())
                                        .storeName(alias.getStore().getFullName())
                                        .text(alias.getRawReceiptText())
                                        .seen(alias.getSeenCount())
                                        .build())
                                .toList())
                        .build())
                .toList();
        return ProductAdminResponse.builder()
                .id(product.getId())
                .externalId(product.getExternalId())
                .fullName(product.getFullName())
                .acronym(product.getAcronym())
                .country(product.getCountry())
                .baseUnit(product.getBaseUnit() == null ? null : product.getBaseUnit().name())
                .essential(product.isEssential())
                .logoUrl(product.getLogoUrl())
                .primaryColor(product.getPrimaryColor())
                .items(rows)
                .build();
    }

    private void applyLook(CanonicalProduct product, ProductRequest request) {
        try {
            if (request.getAcronym() != null) {
                product.setAcronym(Acronyms.normalize(request.getAcronym()));
            }
            if (request.getLogoUrl() != null) {
                product.setLogoUrl(request.getLogoUrl().isBlank() ? null : LogoUrls.normalize(request.getLogoUrl()));
            }
            String primary = BrandColors.normalize(request.getPrimaryColor());
            if (primary != null) {
                product.setPrimaryColor(primary);
            }
        } catch (IllegalArgumentException ex) {
            throw bad(ex.getMessage());
        }
    }

    private static void applyItem(CatalogItem item, ProductItemRequest request, boolean creating) {
        if (request.getBrand() != null || creating) {
            item.setBrand(text(request.getBrand(), 120, "Brand"));
        }
        if (request.getPackageSize() != null) {
            item.setPackageSize(optional(request.getPackageSize(), 64, "Size"));
        }
        if (request.getAcronym() != null) {
            try {
                item.setAcronym(Acronyms.normalize(request.getAcronym()));
            } catch (IllegalArgumentException ex) {
                throw bad(ex.getMessage());
            }
        }
        if (request.getBarcode() != null) {
            String barcode = request.getBarcode().replaceAll("\\s+", "");
            if (!barcode.isEmpty() && !barcode.matches("\\d{8,14}")) {
                throw bad("Barcode must be 8 to 14 digits");
            }
            item.setBarcode(barcode.isEmpty() ? null : barcode);
        }
    }

    private void refuseDuplicate(UUID self, String name, String country) {
        String folded = fold(name);
        for (CanonicalProduct other : productRepository.findAll()) {
            if (!other.getId().equals(self) && fold(other.getFullName()).equals(folded)
                    && Objects.equals(other.getCountry(), country)) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "This product already exists" + (country == null ? "" : " in " + country));
            }
        }
    }

    private void refuseDuplicateItem(CanonicalProduct product, CatalogItem item) {
        for (CatalogItem other : itemRepository.findAllByCanonicalProduct_IdIn(List.of(product.getId()))) {
            if (!other.getId().equals(item.getId())
                    && fold(other.getBrand()).equals(fold(item.getBrand()))
                    && fold(other.getPackageSize()).equals(fold(item.getPackageSize()))) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "This brand and size already exist");
            }
        }
        if (item.getBarcode() != null) {
            for (CatalogItem other : itemRepository.findAll()) {
                if (!other.getId().equals(item.getId()) && item.getBarcode().equals(other.getBarcode())) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT, "Another item already has this barcode");
                }
            }
        }
    }

    private CanonicalProduct product(UUID id) {
        return productRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Product not found"));
    }

    private CatalogItem item(UUID id) {
        return itemRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Item not found"));
    }

    private String externalId(String text) {
        String base = fold(text).replaceAll("[^a-z0-9]+", "-").replaceAll("(^-+|-+$)", "");
        base = base.isEmpty() ? "product" : base.length() > 60 ? base.substring(0, 60) : base;
        Set<String> taken = new HashSet<>();
        productRepository.findAll().forEach(p -> taken.add(p.getExternalId()));
        String candidate = base;
        int suffix = 2;
        while (taken.contains(candidate)) {
            candidate = base + "-" + suffix++;
        }
        return candidate;
    }

    private static String label(CatalogItem item) {
        return (item.getBrand() == null ? "" : item.getBrand())
                + (item.getPackageSize() == null ? "" : " " + item.getPackageSize());
    }

    private static BaseUnit unit(String raw) {
        if (raw == null || raw.isBlank()) {
            return null;
        }
        try {
            return BaseUnit.valueOf(raw.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException ex) {
            throw bad("Unit must be KG, L or UNIT");
        }
    }

    private static String country(String raw) {
        if (raw == null || raw.isBlank()) {
            return null;
        }
        String code = raw.trim().toUpperCase(Locale.ROOT);
        if (!code.matches("[A-Z]{2}")) {
            throw bad("Country must be a two-letter code, e.g. PL");
        }
        return code;
    }

    private static String text(String raw, int max, String field) {
        String value = raw == null ? "" : raw.trim().replaceAll("\\s+", " ");
        if (value.isEmpty() || value.length() > max) {
            throw bad(field + " must be 1 to " + max + " characters");
        }
        return value;
    }

    private static String optional(String raw, int max, String field) {
        String value = raw == null ? "" : raw.trim().replaceAll("\\s+", " ");
        if (value.length() > max) {
            throw bad(field + " must be at most " + max + " characters");
        }
        return value.isEmpty() ? null : value;
    }

    static String fold(String value) {
        if (value == null) {
            return "";
        }
        return Normalizer.normalize(value, Normalizer.Form.NFD).replaceAll("\\p{M}", "")
                .toLowerCase(Locale.ROOT).trim();
    }

    private static ResponseStatusException bad(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }
}
