package com.tigtech.persfinance.ledger.application;

import com.tigtech.persfinance.identity.domain.User;
import com.tigtech.persfinance.ledger.api.BankResponse;
import com.tigtech.persfinance.ledger.api.UpdateBankRequest;

import java.util.List;
import java.util.UUID;

public interface BankService {
    List<BankResponse> listBanks();

    BankResponse getBank(UUID bankId);

    BankResponse getBankByExternalId(String externalId);

    /** A verified bank's badge and logo can only be changed by a platform admin. */
    BankResponse updateBank(UUID bankId, UpdateBankRequest request, User user);

    /** Platform admins only: locks (true) or unlocks (false) the bank's badge and logo. */
    BankResponse setVerified(UUID bankId, boolean verified, User admin);
}
