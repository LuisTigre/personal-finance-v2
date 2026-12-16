package com.tigtech.persfinance.catalog.application;

import com.tigtech.persfinance.catalog.api.CountryRequest;
import com.tigtech.persfinance.catalog.api.CountryResponse;
import com.tigtech.persfinance.catalog.domain.Country;
import com.tigtech.persfinance.catalog.infrastructure.CountryRepository;
import com.tigtech.persfinance.identity.application.PlatformAdmins;
import com.tigtech.persfinance.identity.domain.User;
import com.tigtech.persfinance.ledger.domain.Bank;
import com.tigtech.persfinance.ledger.infrastructure.BankRepository;
import com.tigtech.persfinance.smartshop.domain.Store;
import com.tigtech.persfinance.smartshop.infrastructure.StoreRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.*;

/**
 * The countries the app serves. Admins add a country by its code; its English name and currency
 * are filled in from the code and can be changed. Codes that stores or banks already use but no
 * admin added yet are listed too, so they can be added with one tap.
 */
@Service
@RequiredArgsConstructor
public class CountryService {

    private static final Set<String> ISO_CODES = Set.of(Locale.getISOCountries());

    private final PlatformAdmins platformAdmins;
    private final CountryRepository countryRepository;
    private final StoreRepository storeRepository;
    private final BankRepository bankRepository;

    /** Saved countries first, by name, then codes only seen on stores or banks. */
    @Transactional(readOnly = true)
    public List<CountryResponse> list(User admin) {
        platformAdmins.requireAdmin(admin);
        Map<String, Long> stores = new HashMap<>();
        for (Store store : storeRepository.findAll()) {
            if (store.getCountry() != null) stores.merge(store.getCountry(), 1L, Long::sum);
        }
        Map<String, Long> banks = new HashMap<>();
        for (Bank bank : bankRepository.findAll()) {
            if (bank.getCountry() != null) banks.merge(bank.getCountry(), 1L, Long::sum);
        }
        List<CountryResponse> result = new ArrayList<>();
        Set<String> saved = new HashSet<>();
        for (Country country : countryRepository.findAllByOrderByNameAsc()) {
            saved.add(country.getCode());
            result.add(response(country.getCode(), country.getName(), country.getCurrency(), true, stores, banks));
        }
        Set<String> seen = new TreeSet<>(stores.keySet());
        seen.addAll(banks.keySet());
        for (String code : seen) {
            if (!saved.contains(code)) {
                result.add(response(code, suggestedName(code), suggestedCurrency(code), false, stores, banks));
            }
        }
        return result;
    }

    @Transactional
    public CountryResponse save(CountryRequest request, User admin) {
        platformAdmins.requireAdmin(admin);
        if (request == null) {
            throw bad("Country details are required");
        }
        String code = code(request.getCode());
        if (countryRepository.existsById(code)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, code + " is already added");
        }
        Country country = Country.builder()
                .code(code)
                .name(name(request.getName(), code))
                .currency(currency(request.getCurrency(), code))
                .createdBy(admin.getId())
                .build();
        countryRepository.save(country);
        return find(code, admin);
    }

    @Transactional
    public CountryResponse update(String rawCode, CountryRequest request, User admin) {
        platformAdmins.requireAdmin(admin);
        String code = code(rawCode);
        Country country = countryRepository.findById(code)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Country not found"));
        if (request != null && request.getName() != null) {
            country.setName(name(request.getName(), code));
        }
        if (request != null && request.getCurrency() != null) {
            country.setCurrency(request.getCurrency().isBlank() ? null : currency(request.getCurrency(), code));
        }
        countryRepository.save(country);
        return find(code, admin);
    }

    private CountryResponse find(String code, User admin) {
        return list(admin).stream().filter(c -> c.getCode().equals(code)).findFirst().orElseThrow();
    }

    private static CountryResponse response(String code, String name, String currency, boolean saved,
                                            Map<String, Long> stores, Map<String, Long> banks) {
        return CountryResponse.builder()
                .code(code)
                .name(name)
                .currency(currency)
                .saved(saved)
                .stores(stores.getOrDefault(code, 0L))
                .banks(banks.getOrDefault(code, 0L))
                .build();
    }

    private static String code(String raw) {
        String code = raw == null ? "" : raw.trim().toUpperCase(Locale.ROOT);
        if (!code.matches("[A-Z]{2}") || !ISO_CODES.contains(code)) {
            throw bad("Use a two-letter country code, e.g. AO");
        }
        return code;
    }

    private static String name(String raw, String code) {
        String name = raw == null || raw.isBlank() ? suggestedName(code) : raw.trim().replaceAll("\\s+", " ");
        if (name.isEmpty() || name.length() > 80) {
            throw bad("Name must be 1 to 80 characters");
        }
        return name;
    }

    private static String currency(String raw, String code) {
        if (raw == null || raw.isBlank()) {
            return suggestedCurrency(code);
        }
        String currency = raw.trim().toUpperCase(Locale.ROOT);
        try {
            return Currency.getInstance(currency).getCurrencyCode();
        } catch (IllegalArgumentException ex) {
            throw bad("Use a three-letter currency code, e.g. AOA");
        }
    }

    static String suggestedName(String code) {
        String name = new Locale.Builder().setRegion(code).build().getDisplayCountry(Locale.ENGLISH);
        return name == null || name.isBlank() || name.equals(code) ? code : name;
    }

    static String suggestedCurrency(String code) {
        try {
            Currency currency = Currency.getInstance(new Locale.Builder().setRegion(code).build());
            return currency == null ? null : currency.getCurrencyCode();
        } catch (IllegalArgumentException ex) {
            return null;
        }
    }

    private static ResponseStatusException bad(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }
}
