package com.tigtech.persfinance.catalog.application;

import com.tigtech.persfinance.catalog.api.CatalogOverviewResponse;
import com.tigtech.persfinance.catalog.api.CountryOverviewResponse;
import com.tigtech.persfinance.identity.application.PlatformAdmins;
import com.tigtech.persfinance.identity.domain.User;
import com.tigtech.persfinance.ledger.domain.Bank;
import com.tigtech.persfinance.ledger.infrastructure.AccountRepository;
import com.tigtech.persfinance.ledger.infrastructure.BankRepository;
import com.tigtech.persfinance.smartshop.domain.MerchantPattern;
import com.tigtech.persfinance.smartshop.domain.Store;
import com.tigtech.persfinance.smartshop.infrastructure.InvoiceRepository;
import com.tigtech.persfinance.smartshop.infrastructure.MerchantPatternRepository;
import com.tigtech.persfinance.smartshop.infrastructure.StoreRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;

/**
 * Counts for the admin's start page, per country: how complete the stores and banks are and
 * where users are, so an admin sees which country needs work. Counts only, never payments.
 */
@Service
@RequiredArgsConstructor
public class CatalogOverviewService {

    private final PlatformAdmins platformAdmins;
    private final StoreRepository storeRepository;
    private final BankRepository bankRepository;
    private final MerchantPatternRepository merchantPatternRepository;
    private final InvoiceRepository invoiceRepository;
    private final AccountRepository accountRepository;
    private final CatalogTaskService catalogTaskService;
    private final com.tigtech.persfinance.catalog.infrastructure.CountryRepository countryRepository;
    private final com.tigtech.persfinance.smartshop.infrastructure.ProductAliasRepository productAliasRepository;

    @Transactional(readOnly = true)
    public CatalogOverviewResponse overview(User admin) {
        platformAdmins.requireAdmin(admin);
        Map<String, CountryOverviewResponse> byCountry = new HashMap<>();
        CountryOverviewResponse totals = new CountryOverviewResponse();

        Map<UUID, Long> payments = counts(invoiceRepository.countByStore());
        Map<UUID, String> storeCountry = new HashMap<>();
        for (Store store : storeRepository.findAll()) {
            storeCountry.put(store.getId(), store.getCountry());
            long used = payments.getOrDefault(store.getId(), 0L);
            for (CountryOverviewResponse row : List.of(row(byCountry, store.getCountry()), totals)) {
                row.setStores(row.getStores() + 1);
                row.setStoresWithLogo(row.getStoresWithLogo() + (blank(store.getLogoUrl()) ? 0 : 1));
                row.setStoresVerified(row.getStoresVerified() + (store.isVerified() ? 1 : 0));
                row.setPayments(row.getPayments() + used);
            }
        }
        for (MerchantPattern rule : merchantPatternRepository.findAll()) {
            String country = rule.getCountry() != null ? rule.getCountry() : storeCountry.get(rule.getStore().getId());
            for (CountryOverviewResponse row : List.of(row(byCountry, country), totals)) {
                row.setRules(row.getRules() + 1);
            }
        }
        Map<UUID, Long> accounts = counts(accountRepository.countByBank());
        for (Bank bank : bankRepository.findAll()) {
            long open = accounts.getOrDefault(bank.getId(), 0L);
            for (CountryOverviewResponse row : List.of(row(byCountry, bank.getCountry()), totals)) {
                row.setBanks(row.getBanks() + 1);
                row.setBanksWithLogo(row.getBanksWithLogo() + (blank(bank.getLogoUrl()) ? 0 : 1));
                row.setBanksVerified(row.getBanksVerified() + (bank.isVerified() ? 1 : 0));
                row.setAccounts(row.getAccounts() + open);
            }
        }

        Map<String, String> names = new HashMap<>();
        countryRepository.findAll().forEach(c -> names.put(c.getCode(), c.getName()));
        for (CountryOverviewResponse row : byCountry.values()) {
            if (row.getCountry() != null) {
                row.setName(names.getOrDefault(row.getCountry(), CountryService.suggestedName(row.getCountry())));
            }
        }
        List<CountryOverviewResponse> countries = new ArrayList<>(byCountry.values());
        countries.sort(Comparator.comparing((CountryOverviewResponse r) -> r.getCountry() == null)
                .thenComparing(CountryOverviewResponse::getAccounts, Comparator.reverseOrder())
                .thenComparing(CountryOverviewResponse::getStores, Comparator.reverseOrder())
                .thenComparing(r -> r.getCountry() == null ? "" : r.getCountry()));
        return CatalogOverviewResponse.builder()
                .totals(totals)
                .countries(countries)
                .todo(catalogTaskService.tasks(admin).getCounts())
                .receiptTextsToLink(productAliasRepository.countUnlinked())
                .build();
    }

    private static CountryOverviewResponse row(Map<String, CountryOverviewResponse> rows, String country) {
        return rows.computeIfAbsent(country, code -> {
            CountryOverviewResponse row = new CountryOverviewResponse();
            row.setCountry(code);
            return row;
        });
    }

    private static Map<UUID, Long> counts(List<Object[]> rows) {
        Map<UUID, Long> counts = new HashMap<>();
        for (Object[] row : rows) {
            counts.put((UUID) row[0], ((Number) row[1]).longValue());
        }
        return counts;
    }

    private static boolean blank(String value) {
        return value == null || value.isBlank();
    }
}
