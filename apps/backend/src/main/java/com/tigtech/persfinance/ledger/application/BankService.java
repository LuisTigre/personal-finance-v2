package com.tigtech.persfinance.ledger.application;

import com.tigtech.persfinance.ledger.api.BankResponse;
import com.tigtech.persfinance.ledger.api.UpdateBankRequest;

import java.util.List;
import java.util.UUID;

public interface BankService {
    List<BankResponse> listBanks();

    BankResponse getBank(UUID bankId);

    BankResponse getBankByExternalId(String externalId);

    BankResponse updateBank(UUID bankId, UpdateBankRequest request);
}
