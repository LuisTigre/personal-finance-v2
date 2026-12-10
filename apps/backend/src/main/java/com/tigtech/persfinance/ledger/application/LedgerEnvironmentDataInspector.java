package com.tigtech.persfinance.ledger.application;

import com.tigtech.persfinance.identity.application.EnvironmentDataInspector;
import com.tigtech.persfinance.ledger.infrastructure.AccountRepository;
import com.tigtech.persfinance.ledger.infrastructure.TransactionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.UUID;

@Service
@RequiredArgsConstructor
public class LedgerEnvironmentDataInspector implements EnvironmentDataInspector {

    private final TransactionRepository transactionRepository;
    private final AccountRepository accountRepository;

    @Override
    public boolean hasTransactions(UUID environmentId) {
        return transactionRepository.existsByEnvironmentId(environmentId);
    }

    @Override
    public boolean hasAccounts(UUID environmentId) {
        return !accountRepository.findAllByEnvironmentId(environmentId).isEmpty();
    }
}
