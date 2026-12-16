package com.tigtech.persfinance.identity.domain;

/**
 * Role across the whole platform, separate from the per-environment {@link EnvironmentRole}.
 * ADMIN looks after the shared catalogue of banks and stores: it verifies their names and logos.
 */
public enum PlatformRole {
    USER,
    ADMIN
}
