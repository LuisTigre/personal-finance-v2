package com.tigtech.persfinance.ledger.application;

import com.tigtech.persfinance.ledger.api.BankResponse;
import com.tigtech.persfinance.ledger.domain.Bank;
import com.tigtech.persfinance.ledger.infrastructure.BankRepository;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class BankServiceImplTest {

    private final BankRepository banks = mock(BankRepository.class);
    private final BankServiceImpl service = new BankServiceImpl(banks, mock(com.tigtech.persfinance.identity.application.PlatformAdmins.class));

    @Test
    void listReturnsTheStoredFields() {
        UUID id = UUID.fromString("11111111-1111-1111-1111-111111111111");
        when(banks.findAllByOrderByFullNameAsc()).thenReturn(List.of(Bank.builder()
                .id(id)
                .externalId("millennium")
                .fullName("Bank Millennium")
                .acronym("BM")
                .swiftBic("BIGBPLPWXXX")
                .country("PL")
                .defaultCurrency("PLN")
                .primaryColor("#bd004f")
                .secondaryColor("#ffffff")
                .logoUrl("/bank-logos/millennium.svg")
                .build()));

        BankResponse response = service.listBanks().get(0);

        assertEquals(id, response.getId());
        assertEquals("millennium", response.getExternalId());
        assertEquals("Bank Millennium", response.getFullName());
        assertEquals("BM", response.getAcronym());
        assertEquals("BIGBPLPWXXX", response.getSwiftBic());
        assertEquals("PL", response.getCountry());
        assertEquals("PLN", response.getDefaultCurrency());
        assertEquals("#bd004f", response.getPrimaryColor());
        assertEquals("#ffffff", response.getSecondaryColor());
        assertEquals("/bank-logos/millennium.svg", response.getLogoUrl());
    }

    @Test
    void missingCodeIsNotFound() {
        when(banks.findByExternalId("revolut")).thenReturn(Optional.empty());
        assertThrows(ResponseStatusException.class, () -> service.getBankByExternalId("revolut"));
    }
}
