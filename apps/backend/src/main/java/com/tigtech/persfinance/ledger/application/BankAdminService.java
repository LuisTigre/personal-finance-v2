package com.tigtech.persfinance.ledger.application;

import com.tigtech.persfinance.identity.application.PlatformAdmins;
import com.tigtech.persfinance.identity.domain.User;
import com.tigtech.persfinance.ledger.api.AdminBankRequest;
import com.tigtech.persfinance.ledger.api.BankAdminResponse;
import com.tigtech.persfinance.ledger.domain.Bank;
import com.tigtech.persfinance.ledger.infrastructure.AccountRepository;
import com.tigtech.persfinance.ledger.infrastructure.BankRepository;
import com.tigtech.persfinance.shared.domain.Acronyms;
import com.tigtech.persfinance.shared.domain.BrandColors;
import com.tigtech.persfinance.shared.domain.LogoUrls;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.text.Normalizer;
import java.time.Instant;
import java.util.*;

/**
 * Admins keep the shared bank list: add the banks of a new country ahead of its users, and fix
 * a bank's name, country, currency or SWIFT. Banks an admin adds start verified.
 */
@Service
@RequiredArgsConstructor
public class BankAdminService {

    private final PlatformAdmins platformAdmins;
    private final BankRepository bankRepository;
    private final AccountRepository accountRepository;

    @Transactional(readOnly = true)
    public List<BankAdminResponse> list(String query, String country, User admin) {
        platformAdmins.requireAdmin(admin);
        Map<UUID, Long> usage = accountsByBank();
        String needle = fold(query);
        String code = country == null ? "" : country.trim().toUpperCase(Locale.ROOT);
        return bankRepository.findAllByOrderByFullNameAsc().stream()
                .filter(bank -> code.isEmpty() || code.equals(bank.getCountry()))
                .filter(bank -> needle.isEmpty() || fold(bank.getFullName()).contains(needle)
                        || fold(bank.getAcronym()).contains(needle) || fold(bank.getSwiftBic()).contains(needle))
                .map(bank -> BankAdminResponse.builder()
                        .bank(BankServiceImpl.toResponse(bank))
                        .accounts(usage.getOrDefault(bank.getId(), 0L))
                        .build())
                .toList();
    }

    @Transactional
    public BankAdminResponse create(AdminBankRequest request, User admin) {
        platformAdmins.requireAdmin(admin);
        if (request == null) {
            throw bad("Bank details are required");
        }
        String name = name(request.getFullName());
        String country = country(request.getCountry());
        if (country == null) {
            throw bad("Country is required, e.g. AO");
        }
        refuseDuplicate(null, name, country, swift(request.getSwiftBic()));
        Instant now = Instant.now();
        Bank bank = Bank.builder()
                .externalId(externalId(name + " " + country))
                .fullName(name)
                .country(country)
                .verified(true)
                .verifiedBy(admin.getId())
                .verifiedAt(now)
                .updatedAt(now)
                .build();
        apply(bank, request);
        if (bank.getAcronym() == null) {
            bank.setAcronym(Acronyms.fromName(name));
        }
        return response(bankRepository.save(bank));
    }

    @Transactional
    public BankAdminResponse update(UUID bankId, AdminBankRequest request, User admin) {
        platformAdmins.requireAdmin(admin);
        Bank bank = bankRepository.findById(bankId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Bank not found"));
        if (request == null) {
            return response(bank);
        }
        String name = request.getFullName() == null ? bank.getFullName() : name(request.getFullName());
        String country = request.getCountry() == null ? bank.getCountry() : country(request.getCountry());
        if (country == null) {
            throw bad("Country is required, e.g. AO");
        }
        String swift = request.getSwiftBic() == null ? bank.getSwiftBic() : swift(request.getSwiftBic());
        refuseDuplicate(bank.getId(), name, country, swift);
        bank.setFullName(name);
        bank.setCountry(country);
        apply(bank, request);
        bank.setUpdatedAt(Instant.now());
        return response(bankRepository.save(bank));
    }

    private void apply(Bank bank, AdminBankRequest request) {
        try {
            if (request.getAcronym() != null) {
                bank.setAcronym(Acronyms.normalize(request.getAcronym()));
            }
            if (request.getLogoUrl() != null) {
                bank.setLogoUrl(request.getLogoUrl().isBlank() ? null : LogoUrls.normalize(request.getLogoUrl()));
            }
            String primary = BrandColors.normalize(request.getPrimaryColor());
            if (primary != null) {
                bank.setPrimaryColor(primary);
            }
            String secondary = BrandColors.normalize(request.getSecondaryColor());
            if (secondary != null) {
                bank.setSecondaryColor(secondary);
            }
        } catch (IllegalArgumentException ex) {
            throw bad(ex.getMessage());
        }
        if (request.getDefaultCurrency() != null) {
            String currency = request.getDefaultCurrency().trim().toUpperCase(Locale.ROOT);
            if (!currency.isEmpty() && !currency.matches("[A-Z]{3}")) {
                throw bad("Currency must be a three-letter code, e.g. AOA");
            }
            bank.setDefaultCurrency(currency.isEmpty() ? null : currency);
        }
        if (request.getSwiftBic() != null) {
            bank.setSwiftBic(swift(request.getSwiftBic()));
        }
    }

    private void refuseDuplicate(UUID self, String name, String country, String swift) {
        String folded = fold(name);
        for (Bank other : bankRepository.findAll()) {
            if (other.getId().equals(self)) {
                continue;
            }
            if (fold(other.getFullName()).equals(folded) && country.equals(other.getCountry())) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "A bank with this name already exists in " + country);
            }
            if (swift != null && swift.equalsIgnoreCase(other.getSwiftBic())) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Another bank already has this SWIFT code");
            }
        }
    }

    private BankAdminResponse response(Bank bank) {
        return BankAdminResponse.builder()
                .bank(BankServiceImpl.toResponse(bank))
                .accounts(accountsByBank().getOrDefault(bank.getId(), 0L))
                .build();
    }

    private Map<UUID, Long> accountsByBank() {
        Map<UUID, Long> usage = new HashMap<>();
        for (Object[] row : accountRepository.countByBank()) {
            usage.put((UUID) row[0], ((Number) row[1]).longValue());
        }
        return usage;
    }

    private String externalId(String text) {
        String base = fold(text).replaceAll("[^a-z0-9]+", "-").replaceAll("(^-+|-+$)", "");
        if (base.isEmpty()) {
            base = "bank";
        }
        base = base.length() > 60 ? base.substring(0, 60) : base;
        String candidate = base;
        int suffix = 2;
        while (bankRepository.findByExternalId(candidate).isPresent()) {
            candidate = base + "-" + suffix++;
        }
        return candidate;
    }

    private static String name(String raw) {
        String name = raw == null ? "" : raw.trim().replaceAll("\\s+", " ");
        if (name.isEmpty() || name.length() > 120) {
            throw bad("Name must be 1 to 120 characters");
        }
        return name;
    }

    private static String country(String raw) {
        if (raw == null || raw.isBlank()) {
            return null;
        }
        String code = raw.trim().toUpperCase(Locale.ROOT);
        if (!code.matches("[A-Z]{2}")) {
            throw bad("Country must be a two-letter code, e.g. AO");
        }
        return code;
    }

    private static String swift(String raw) {
        if (raw == null || raw.isBlank()) {
            return null;
        }
        String code = raw.trim().toUpperCase(Locale.ROOT).replace(" ", "");
        if (!code.matches("[A-Z0-9]{8}([A-Z0-9]{3})?")) {
            throw bad("SWIFT must be 8 or 11 letters and digits");
        }
        return code;
    }

    private static String fold(String value) {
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
