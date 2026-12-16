package com.tigtech.persfinance.catalog.application;

import com.tigtech.persfinance.catalog.api.LinePriceResponse;
import com.tigtech.persfinance.catalog.api.ProductPriceResponse;
import com.tigtech.persfinance.identity.domain.User;
import com.tigtech.persfinance.identity.infrastructure.EnvironmentMemberRepository;
import com.tigtech.persfinance.ledger.domain.TransactionStatus;
import com.tigtech.persfinance.smartshop.domain.CatalogItem;
import com.tigtech.persfinance.smartshop.domain.Store;
import com.tigtech.persfinance.smartshop.infrastructure.CatalogItemRepository;
import com.tigtech.persfinance.smartshop.infrastructure.StoreRepository;
import jakarta.persistence.EntityManager;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Duration;
import java.time.Instant;
import java.util.*;
import java.util.stream.Collectors;

/**
 * Where the products a workspace buys are cheapest.
 *
 * <p>Prices come from receipt lines linked to the product catalogue, per unit (line amount over
 * quantity), and are only compared within one currency. A store's price is the lower of what this
 * workspace paid there last and what other workspaces typically paid there. Other workspaces'
 * purchases are never shown one by one: only their median over a recent window (90 days by
 * default), and only when enough other workspaces (3 by default, never fewer than 2) bought the
 * product at that store. Admins change both in {@link PlatformSettingsService}.
 */
@Service
@RequiredArgsConstructor
public class PriceComparisonService {

    private static final Duration OWN_HISTORY = Duration.ofDays(365);
    private static final BigDecimal NOTICEABLE = new BigDecimal("0.01");

    private final EnvironmentMemberRepository environmentMemberRepository;
    private final CatalogItemRepository catalogItemRepository;
    private final StoreRepository storeRepository;
    private final EntityManager entityManager;
    private final PlatformSettingsService settings;

    /** The products this workspace bought in the last year, best saving first. */
    @Transactional(readOnly = true)
    public List<ProductPriceResponse> products(UUID environmentId, User user) {
        requireMember(environmentId, user);
        Prices prices = load(environmentId, null);
        List<ProductPriceResponse> rows = new ArrayList<>();
        for (Map.Entry<UUID, List<Purchase>> entry : prices.own.entrySet()) {
            List<Purchase> own = entry.getValue();
            Purchase last = own.get(0);
            CatalogItem item = prices.items.get(entry.getKey());
            if (item == null) {
                continue;
            }
            List<ProductPriceResponse.StorePrice> stores = storePrices(prices, item.getId(), last.currency());
            ProductPriceResponse.StorePrice cheapest = stores.isEmpty() ? null : stores.get(0);
            rows.add(ProductPriceResponse.builder()
                    .itemId(item.getId())
                    .productName(item.getCanonicalProduct().getFullName())
                    .brand(item.getBrand())
                    .packageSize(item.getPackageSize())
                    .baseUnit(item.getCanonicalProduct().getBaseUnit() == null ? null : item.getCanonicalProduct().getBaseUnit().name())
                    .currency(last.currency())
                    .purchases(own.size())
                    .lastUnitPrice(last.unitPrice())
                    .lastStoreId(last.storeId())
                    .lastStoreName(storeName(prices, last.storeId()))
                    .lastDate(last.date())
                    .cheapestStoreId(cheapest == null ? null : cheapest.getStoreId())
                    .cheapestStoreName(cheapest == null ? null : cheapest.getStoreName())
                    .cheapestUnitPrice(cheapest == null ? null : cheapest.getUnitPrice())
                    .saving(saving(last.unitPrice(), last.storeId(), cheapest))
                    .stores(stores)
                    .build());
        }
        rows.sort(Comparator.comparing((ProductPriceResponse r) -> r.getSaving() == null ? BigDecimal.ZERO : r.getSaving()).reversed()
                .thenComparing(ProductPriceResponse::getPurchases, Comparator.reverseOrder())
                .thenComparing(ProductPriceResponse::getProductName, String.CASE_INSENSITIVE_ORDER));
        return rows;
    }

    /** The lines of one receipt that are known products, and where each is cheaper. */
    @Transactional(readOnly = true)
    public List<LinePriceResponse> lines(UUID environmentId, UUID paymentId, User user) {
        requireMember(environmentId, user);
        Prices prices = load(environmentId, paymentId);
        List<LinePriceResponse> rows = new ArrayList<>();
        for (Purchase line : prices.lines) {
            CatalogItem item = prices.items.get(line.itemId());
            if (item == null) {
                continue;
            }
            List<ProductPriceResponse.StorePrice> stores = storePrices(prices, item.getId(), line.currency());
            ProductPriceResponse.StorePrice cheapest = stores.isEmpty() ? null : stores.get(0);
            rows.add(LinePriceResponse.builder()
                    .lineId(line.lineId())
                    .itemId(item.getId())
                    .productLabel(label(item))
                    .paidUnitPrice(line.unitPrice())
                    .cheapestStoreId(cheapest == null ? null : cheapest.getStoreId())
                    .cheapestStoreName(cheapest == null ? null : cheapest.getStoreName())
                    .cheapestUnitPrice(cheapest == null ? null : cheapest.getUnitPrice())
                    .saving(saving(line.unitPrice(), line.storeId(), cheapest))
                    .build());
        }
        return rows;
    }

    private static BigDecimal saving(BigDecimal paid, UUID paidAt, ProductPriceResponse.StorePrice cheapest) {
        if (cheapest == null || cheapest.getStoreId().equals(paidAt) || paid == null) {
            return null;
        }
        BigDecimal diff = paid.subtract(cheapest.getUnitPrice());
        return diff.compareTo(NOTICEABLE) >= 0 ? diff.setScale(2, RoundingMode.HALF_UP) : null;
    }

    /** Each store's price for this item in this currency, cheapest first. */
    private static List<ProductPriceResponse.StorePrice> storePrices(Prices prices, UUID itemId, String currency) {
        Map<UUID, Purchase> yourLast = new LinkedHashMap<>();
        for (Purchase p : prices.own.getOrDefault(itemId, List.of())) {
            if (p.currency().equals(currency)) {
                yourLast.putIfAbsent(p.storeId(), p);
            }
        }
        Map<UUID, BigDecimal> others = othersTypical(prices.others.getOrDefault(itemId, List.of()), currency, prices.minOtherWorkspaces);
        Set<UUID> storeIds = new LinkedHashSet<>(yourLast.keySet());
        storeIds.addAll(others.keySet());
        List<ProductPriceResponse.StorePrice> rows = new ArrayList<>();
        for (UUID storeId : storeIds) {
            Purchase mine = yourLast.get(storeId);
            BigDecimal theirs = others.get(storeId);
            BigDecimal best = mine == null ? theirs : theirs == null ? mine.unitPrice() : mine.unitPrice().min(theirs);
            Store store = prices.stores.get(storeId);
            rows.add(ProductPriceResponse.StorePrice.builder()
                    .storeId(storeId)
                    .storeName(store == null ? "Store" : store.getFullName())
                    .acronym(store == null ? null : store.getAcronym())
                    .logoUrl(store == null ? null : store.getLogoUrl())
                    .primaryColor(store == null ? null : store.getPrimaryColor())
                    .yourUnitPrice(mine == null ? null : mine.unitPrice())
                    .yourLastDate(mine == null ? null : mine.date())
                    .othersUnitPrice(theirs)
                    .unitPrice(best)
                    .build());
        }
        rows.sort(Comparator.comparing(ProductPriceResponse.StorePrice::getUnitPrice)
                .thenComparing(ProductPriceResponse.StorePrice::getStoreName, String.CASE_INSENSITIVE_ORDER));
        return rows;
    }

    /** Per store: the median price of other workspaces, only where enough of them bought it. */
    private static Map<UUID, BigDecimal> othersTypical(List<Purchase> purchases, String currency, int minWorkspaces) {
        Map<UUID, List<Purchase>> byStore = purchases.stream()
                .filter(p -> p.currency().equals(currency))
                .collect(Collectors.groupingBy(Purchase::storeId));
        Map<UUID, BigDecimal> typical = new HashMap<>();
        byStore.forEach((storeId, rows) -> {
            long workspaces = rows.stream().map(Purchase::environmentId).distinct().count();
            if (workspaces >= minWorkspaces) {
                typical.put(storeId, median(rows.stream().map(Purchase::unitPrice).sorted().toList()));
            }
        });
        return typical;
    }

    private static BigDecimal median(List<BigDecimal> sorted) {
        int n = sorted.size();
        BigDecimal mid = n % 2 == 1 ? sorted.get(n / 2)
                : sorted.get(n / 2 - 1).add(sorted.get(n / 2)).divide(BigDecimal.valueOf(2), 4, RoundingMode.HALF_UP);
        return mid.setScale(2, RoundingMode.HALF_UP);
    }

    private Prices load(UUID environmentId, UUID paymentId) {
        Instant now = Instant.now();
        Prices prices = new Prices();
        prices.minOtherWorkspaces = settings.intValue(PlatformSettingsService.Setting.PRICE_MIN_OTHER_WORKSPACES);
        List<Purchase> own = purchases(" and inv.environmentId = :env", Map.of("env", environmentId), now.minus(OWN_HISTORY), null);
        for (Purchase p : own) {
            prices.own.computeIfAbsent(p.itemId(), id -> new ArrayList<>()).add(p);
        }
        if (paymentId != null) {
            // The receipt's own lines, however old.
            prices.lines.addAll(purchases(" and inv.environmentId = :env and parent.id = :payment",
                    Map.of("env", environmentId, "payment", paymentId), null, null));
        }
        Set<UUID> itemIds = new HashSet<>(prices.own.keySet());
        prices.lines.forEach(p -> itemIds.add(p.itemId()));
        if (itemIds.isEmpty()) {
            return prices;
        }
        for (Purchase p : purchases(" and inv.environmentId <> :env", Map.of("env", environmentId), now.minus(Duration.ofDays(settings.intValue(PlatformSettingsService.Setting.PRICE_OTHERS_WINDOW_DAYS))), itemIds)) {
            prices.others.computeIfAbsent(p.itemId(), id -> new ArrayList<>()).add(p);
        }
        catalogItemRepository.findAllById(itemIds).forEach(item -> prices.items.put(item.getId(), item));
        Set<UUID> storeIds = new HashSet<>();
        prices.own.values().forEach(list -> list.forEach(p -> storeIds.add(p.storeId())));
        prices.others.values().forEach(list -> list.forEach(p -> storeIds.add(p.storeId())));
        prices.lines.forEach(p -> storeIds.add(p.storeId()));
        storeRepository.findAllById(storeIds).forEach(store -> prices.stores.put(store.getId(), store));
        return prices;
    }

    /** Receipt lines linked to a product, newest first. */
    @SuppressWarnings("unchecked")
    private List<Purchase> purchases(String where, Map<String, Object> params, Instant since, Collection<UUID> itemIds) {
        String jpql = "select ii.catalogItem.id, inv.store.id, inv.environmentId, line.id, line.amount, line.quantity,"
                + " parent.transactionDate, parent.currency"
                + " from InvoiceItem ii join ii.invoice inv, Transaction line join line.parent parent"
                + " where ii.transactionId = line.id and ii.catalogItem is not null and inv.store is not null"
                + " and line.status <> :deleted and parent.status <> :deleted and line.amount > 0"
                + where
                + (since == null ? "" : " and parent.transactionDate >= :since")
                + (itemIds == null ? "" : " and ii.catalogItem.id in :items")
                + " order by parent.transactionDate desc";
        var query = entityManager.createQuery(jpql).setParameter("deleted", TransactionStatus.DELETED);
        params.forEach(query::setParameter);
        if (since != null) {
            query.setParameter("since", since);
        }
        if (itemIds != null) {
            query.setParameter("items", itemIds);
        }
        List<Purchase> rows = new ArrayList<>();
        for (Object[] row : (List<Object[]>) query.getResultList()) {
            BigDecimal amount = (BigDecimal) row[4];
            BigDecimal quantity = (BigDecimal) row[5];
            BigDecimal unit = quantity == null || quantity.signum() <= 0 ? amount
                    : amount.divide(quantity, 2, RoundingMode.HALF_UP);
            String currency = row[7] == null ? "" : ((String) row[7]).toUpperCase(Locale.ROOT);
            rows.add(new Purchase((UUID) row[0], (UUID) row[1], (UUID) row[2], (UUID) row[3],
                    unit.setScale(2, RoundingMode.HALF_UP), (Instant) row[6], currency));
        }
        return rows;
    }

    private static String storeName(Prices prices, UUID storeId) {
        Store store = prices.stores.get(storeId);
        return store == null ? null : store.getFullName();
    }

    private static String label(CatalogItem item) {
        String brand = String.join(" ", Arrays.stream(new String[]{item.getBrand(), item.getPackageSize()})
                .filter(s -> s != null && !s.isBlank()).toList());
        String product = item.getCanonicalProduct().getFullName();
        return brand.isEmpty() ? product : product + " · " + brand;
    }

    private void requireMember(UUID environmentId, User user) {
        environmentMemberRepository.findByEnvironmentIdAndUserId(environmentId, user.getId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied to environment"));
    }

    private record Purchase(UUID itemId, UUID storeId, UUID environmentId, UUID lineId,
                            BigDecimal unitPrice, Instant date, String currency) {}

    private static final class Prices {
        /** How many other workspaces must have bought an item at a store before their median shows. */
        int minOtherWorkspaces;
        /** This workspace's purchases per item, newest first. */
        final Map<UUID, List<Purchase>> own = new LinkedHashMap<>();
        /** Other workspaces' recent purchases per item. Never returned one by one. */
        final Map<UUID, List<Purchase>> others = new HashMap<>();
        final List<Purchase> lines = new ArrayList<>();
        final Map<UUID, CatalogItem> items = new HashMap<>();
        final Map<UUID, Store> stores = new HashMap<>();
    }
}
