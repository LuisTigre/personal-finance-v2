package com.tigtech.persfinance.ledger.application;

import com.tigtech.persfinance.ledger.api.BankResponse;
import com.tigtech.persfinance.ledger.api.UpdateBankRequest;
import com.tigtech.persfinance.ledger.domain.Bank;
import com.tigtech.persfinance.ledger.infrastructure.BankRepository;
import com.tigtech.persfinance.shared.domain.Acronyms;
import com.tigtech.persfinance.shared.domain.LogoUrls;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class BankServiceImpl implements BankService {

    private final BankRepository bankRepository;

    @Override
    public List<BankResponse> listBanks() {
        return bankRepository.findAllByOrderByFullNameAsc().stream()
                .map(BankServiceImpl::toResponse)
                .toList();
    }

    @Override
    public BankResponse getBank(UUID bankId) {
        return bankRepository.findById(bankId)
                .map(BankServiceImpl::toResponse)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Bank not found"));
    }

    @Override
    public BankResponse updateBank(UUID bankId, UpdateBankRequest request) {
        Bank bank = bankRepository.findById(bankId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Bank not found"));
        if (request != null && request.getAcronym() != null) {
            bank.setAcronym(Acronyms.normalize(request.getAcronym()));
        }
        if (request != null && request.getLogoUrl() != null) {
            bank.setLogoUrl(logoUrl(request.getLogoUrl()));
        }
        if (request != null && (request.getAcronym() != null || request.getLogoUrl() != null)) {
            bank = bankRepository.save(bank);
        }
        return toResponse(bank);
    }

    @Override
    public BankResponse getBankByExternalId(String externalId) {
        return bankRepository.findByExternalId(externalId)
                .map(BankServiceImpl::toResponse)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Bank not found"));
    }

    private static String logoUrl(String raw) {
        try {
            return LogoUrls.normalize(raw);
        } catch (IllegalArgumentException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, ex.getMessage());
        }
    }

    static BankResponse toResponse(Bank bank) {
        return BankResponse.builder()
                .id(bank.getId())
                .externalId(bank.getExternalId())
                .fullName(bank.getFullName())
                .acronym(bank.getAcronym())
                .swiftBic(bank.getSwiftBic())
                .country(bank.getCountry())
                .defaultCurrency(bank.getDefaultCurrency())
                .primaryColor(bank.getPrimaryColor())
                .secondaryColor(bank.getSecondaryColor())
                .logoUrl(bank.getLogoUrl())
                .build();
    }
}
