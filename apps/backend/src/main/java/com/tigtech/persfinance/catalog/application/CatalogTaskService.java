package com.tigtech.persfinance.catalog.application;

import com.tigtech.persfinance.catalog.api.CatalogReportResponse;
import com.tigtech.persfinance.catalog.api.CatalogTaskResponse;
import com.tigtech.persfinance.catalog.api.CatalogTasksResponse;
import com.tigtech.persfinance.catalog.domain.CatalogReport;
import com.tigtech.persfinance.catalog.domain.CatalogReportStatus;
import com.tigtech.persfinance.catalog.domain.CatalogTargetType;
import com.tigtech.persfinance.catalog.infrastructure.CatalogReportRepository;
import com.tigtech.persfinance.identity.application.PlatformAdmins;
import com.tigtech.persfinance.identity.domain.User;
import com.tigtech.persfinance.ledger.domain.Bank;
import com.tigtech.persfinance.ledger.infrastructure.BankRepository;
import com.tigtech.persfinance.smartshop.domain.Store;
import com.tigtech.persfinance.smartshop.infrastructure.InvoiceRepository;
import com.tigtech.persfinance.smartshop.infrastructure.StoreRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.*;

/**
 * The admin's to-do list for the shared catalogue, worked out on each request so it is never
 * stale: entries users reported, banks and stores without a logo (most used first), and
 * unverified logos to check (most recently changed first, since a bad edit shows to everyone).
 */
@Service
@RequiredArgsConstructor
public class CatalogTaskService {

    public static final String REPORTED = "REPORTED";
    public static final String MISSING_LOGO = "MISSING_LOGO";
    public static final String REVIEW_LOGO = "REVIEW_LOGO";
    private static final int LIMIT_PER_TYPE = 100;

    private final PlatformAdmins platformAdmins;
    private final CatalogReportRepository reportRepository;
    private final StoreRepository storeRepository;
    private final BankRepository bankRepository;
    private final InvoiceRepository invoiceRepository;

    @Transactional(readOnly = true)
    public CatalogTasksResponse tasks(User admin) {
        platformAdmins.requireAdmin(admin);
        Map<UUID, Long> usage = new HashMap<>();
        for (Object[] row : invoiceRepository.countByStore()) {
            usage.put((UUID) row[0], ((Number) row[1]).longValue());
        }
        Map<UUID, Store> stores = new HashMap<>();
        storeRepository.findAll().forEach(store -> stores.put(store.getId(), store));
        Map<UUID, Bank> banks = new HashMap<>();
        bankRepository.findAll().forEach(bank -> banks.put(bank.getId(), bank));

        // Reported: one task per entry, its open reports newest first.
        Map<String, List<CatalogReport>> byTarget = new LinkedHashMap<>();
        for (CatalogReport report : reportRepository.findAllByStatusOrderByCreatedAtDesc(CatalogReportStatus.OPEN)) {
            byTarget.computeIfAbsent(key(report.getTargetType(), report.getTargetId()), k -> new ArrayList<>()).add(report);
        }
        List<CatalogTaskResponse> reported = new ArrayList<>();
        for (List<CatalogReport> reports : byTarget.values()) {
            CatalogReport first = reports.get(0);
            List<CatalogReportResponse> open = reports.stream().map(CatalogReportService::toResponse).toList();
            CatalogTaskResponse task = first.getTargetType() == CatalogTargetType.STORE
                    ? storeTask(REPORTED, stores.get(first.getTargetId()), usage, open)
                    : bankTask(REPORTED, banks.get(first.getTargetId()), open);
            if (task != null) {
                reported.add(task);
            }
        }
        Set<String> taken = new HashSet<>(byTarget.keySet());

        List<CatalogTaskResponse> missing = new ArrayList<>();
        banks.values().stream()
                .filter(bank -> blank(bank.getLogoUrl()) && !taken.contains(key(CatalogTargetType.BANK, bank.getId())))
                .sorted(Comparator.comparing(Bank::getFullName, String.CASE_INSENSITIVE_ORDER))
                .forEach(bank -> missing.add(bankTask(MISSING_LOGO, bank, List.of())));
        stores.values().stream()
                .filter(store -> blank(store.getLogoUrl()) && !taken.contains(key(CatalogTargetType.STORE, store.getId())))
                .sorted(Comparator.comparingLong((Store store) -> usage.getOrDefault(store.getId(), 0L)).reversed()
                        .thenComparing(Store::getFullName, String.CASE_INSENSITIVE_ORDER))
                .limit(LIMIT_PER_TYPE)
                .forEach(store -> missing.add(storeTask(MISSING_LOGO, store, usage, List.of())));

        List<CatalogTaskResponse> review = new ArrayList<>();
        banks.values().stream()
                .filter(bank -> !bank.isVerified() && !blank(bank.getLogoUrl()) && !taken.contains(key(CatalogTargetType.BANK, bank.getId())))
                .forEach(bank -> review.add(bankTask(REVIEW_LOGO, bank, List.of())));
        stores.values().stream()
                .filter(store -> !store.isVerified() && !blank(store.getLogoUrl()) && !taken.contains(key(CatalogTargetType.STORE, store.getId())))
                .forEach(store -> review.add(storeTask(REVIEW_LOGO, store, usage, List.of())));
        review.sort(Comparator.comparing(CatalogTaskResponse::getUpdatedAt, Comparator.nullsLast(Comparator.reverseOrder()))
                .thenComparing(task -> task.getUsage() == null ? 0L : task.getUsage(), Comparator.reverseOrder()));
        List<CatalogTaskResponse> reviewTop = review.size() > LIMIT_PER_TYPE ? review.subList(0, LIMIT_PER_TYPE) : review;

        List<CatalogTaskResponse> all = new ArrayList<>(reported);
        all.addAll(missing);
        all.addAll(reviewTop);
        Map<String, Integer> counts = new LinkedHashMap<>();
        counts.put(REPORTED, reported.size());
        counts.put(MISSING_LOGO, missing.size());
        counts.put(REVIEW_LOGO, reviewTop.size());
        return CatalogTasksResponse.builder().tasks(all).counts(counts).build();
    }

    private static CatalogTaskResponse storeTask(String type, Store store, Map<UUID, Long> usage, List<CatalogReportResponse> reports) {
        if (store == null) {
            return null;
        }
        return CatalogTaskResponse.builder()
                .type(type)
                .targetType(CatalogTargetType.STORE)
                .targetId(store.getId())
                .name(store.getFullName())
                .acronym(store.getAcronym())
                .country(store.getCountry())
                .logoUrl(store.getLogoUrl())
                .primaryColor(store.getPrimaryColor())
                .secondaryColor(store.getSecondaryColor())
                .verified(store.isVerified())
                .usage(usage.getOrDefault(store.getId(), 0L))
                .updatedAt(store.getUpdatedAt())
                .reports(reports)
                .build();
    }

    private static CatalogTaskResponse bankTask(String type, Bank bank, List<CatalogReportResponse> reports) {
        if (bank == null) {
            return null;
        }
        return CatalogTaskResponse.builder()
                .type(type)
                .targetType(CatalogTargetType.BANK)
                .targetId(bank.getId())
                .name(bank.getFullName())
                .acronym(bank.getAcronym())
                .country(bank.getCountry())
                .logoUrl(bank.getLogoUrl())
                .primaryColor(bank.getPrimaryColor())
                .secondaryColor(bank.getSecondaryColor())
                .verified(bank.isVerified())
                .updatedAt(bank.getUpdatedAt())
                .reports(reports)
                .build();
    }

    private static String key(CatalogTargetType type, UUID id) {
        return type + ":" + id;
    }

    private static boolean blank(String value) {
        return value == null || value.isBlank();
    }

}
