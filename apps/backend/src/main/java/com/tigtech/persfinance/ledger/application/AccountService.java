package com.tigtech.persfinance.ledger.application;

import com.tigtech.persfinance.identity.domain.User;
import com.tigtech.persfinance.ledger.api.AccountResponse;
import com.tigtech.persfinance.ledger.api.CreateAccountRequest;
import com.tigtech.persfinance.ledger.api.UpdateAccountRequest;
import java.util.List;
import java.util.UUID;

public interface AccountService {
    AccountResponse createAccount(UUID environmentId, User user, CreateAccountRequest request);
    List<AccountResponse> getAccountsForEnvironment(UUID environmentId, User user);
    AccountResponse getAccountDetails(UUID environmentId, UUID accountId, User user);
    AccountResponse updateAccount(UUID environmentId, UUID accountId, User user, UpdateAccountRequest request);
    void deleteAccount(UUID environmentId, UUID accountId, User user);
}
