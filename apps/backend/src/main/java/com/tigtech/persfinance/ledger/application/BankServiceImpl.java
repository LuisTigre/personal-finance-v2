package com.tigtech.persfinance.ledger.application;

import com.tigtech.persfinance.ledger.api.BankResponse;
import com.tigtech.persfinance.ledger.domain.Bank;
import com.tigtech.persfinance.ledger.infrastructure.BankRepository;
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
    public BankResponse getBankByExternalId(String externalId) {
        return bankRepository.findByExternalId(externalId)
                .map(BankServiceImpl::toResponse)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Bank not found"));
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
