package com.tigtech.persfinance.identity.application;

import java.util.UUID;

/**
 * Questions identity needs to ask about the data inside a workspace.
 * Owned by identity and implemented by the ledger, so identity never depends on it.
 */
public interface EnvironmentDataInspector {

    boolean hasTransactions(UUID environmentId);

    boolean hasAccounts(UUID environmentId);
}
