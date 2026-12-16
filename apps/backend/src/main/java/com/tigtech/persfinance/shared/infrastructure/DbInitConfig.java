package com.tigtech.persfinance.shared.infrastructure;

import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import javax.sql.DataSource;
import java.sql.Connection;
import java.sql.Statement;

@Configuration
public class DbInitConfig {

    /** Runs before the other startup runners, so they see every column it adds. */
    @Bean
    @org.springframework.core.annotation.Order(org.springframework.core.Ordered.HIGHEST_PRECEDENCE)
    public CommandLineRunner initDatabase(DataSource dataSource) {
        return args -> {
            try (Connection conn = dataSource.getConnection();
                 Statement stmt = conn.createStatement()) {
                
                System.out.println("Running manual schema update...");

                // Flyway does not run on its own here (Spring Boot 4 needs spring-boot-starter-flyway),
                // so V34's column is also ensured at startup. Nullable, no existing row changes.
                try {
                    stmt.execute("ALTER TABLE accounts ADD COLUMN IF NOT EXISTS monthly_payment NUMERIC(38, 2)");
                    System.out.println("accounts.monthly_payment column ensured.");
                } catch (Exception e) {
                    System.out.println("Note: Could not add accounts.monthly_payment: " + e.getMessage());
                }

                ensureDebtTypes(conn);
                ensureRecurringItems(conn);
                ensureMerchantCatalog(conn);
                ensureCatalogReports(conn);
                ensureMerchantPatterns(conn);
                ensureCountries(conn);
                ensureReceiptProductLinks(conn);
                ensurePlatformSettings(conn);

                // Accounts store their type and category as text. A table once created by Hibernate
                // may carry a check that lists only the old values; drop it so "owed to me" accounts
                // (RECEIVABLE / RECEIVABLES) can be saved. No row changes.
                try {
                    stmt.execute("ALTER TABLE accounts DROP CONSTRAINT IF EXISTS accounts_category_check");
                    stmt.execute("ALTER TABLE accounts DROP CONSTRAINT IF EXISTS accounts_account_type_check");
                } catch (Exception e) {
                    System.out.println("Note: Could not drop account enum checks: " + e.getMessage());
                }

                try {
                    stmt.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash VARCHAR(255)");
                    System.out.println("users.password_hash column ensured.");
                } catch (Exception e) {
                    System.out.println("Note: Could not add users.password_hash: " + e.getMessage());
                }
                
                // Add columns to pending_receipts if they don't exist
                try {
                    stmt.execute("ALTER TABLE pending_receipts ADD COLUMN IF NOT EXISTS error_message TEXT");
                    stmt.execute("ALTER TABLE pending_receipts ADD COLUMN IF NOT EXISTS taxonomy_json TEXT");
                    stmt.execute("ALTER TABLE pending_receipts ADD COLUMN IF NOT EXISTS processed_at TIMESTAMP");
                    System.out.println("Columns added to pending_receipts successfully.");
                } catch (Exception e) {
                    System.out.println("Note: Could not add columns (maybe they already exist?): " + e.getMessage());
                }

                // Create pending_receipt_items table
                String createTable = """
                    CREATE TABLE IF NOT EXISTS pending_receipt_items (
                        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                        pending_receipt_id UUID NOT NULL REFERENCES pending_receipts(id) ON DELETE CASCADE,
                        product_pl TEXT,
                        product_en TEXT,
                        quantity NUMERIC(15, 3),
                        unit_price NUMERIC(15, 2),
                        total NUMERIC(15, 2),
                        discount NUMERIC(15, 2),
                        final_total NUMERIC(15, 2),
                        category_name TEXT,
                        subcategory_name TEXT,
                        category_confidence INTEGER,
                        category_reason TEXT,
                        category_alt TEXT,
                        subcategory_alt TEXT,
                        category_emoji TEXT,
                        category_color TEXT,
                        category_alt_emoji TEXT,
                        category_alt_color TEXT,
                        subcategory_emoji TEXT,
                        subcategory_alt_emoji TEXT,
                        created_at TIMESTAMP DEFAULT NOW() NOT NULL
                    )
                    """;
                stmt.execute(createTable);
                stmt.execute("CREATE INDEX IF NOT EXISTS idx_pending_receipt_items_receipt_id ON pending_receipt_items(pending_receipt_id)");
                System.out.println("pending_receipt_items table ensured.");

                stmt.execute("ALTER TABLE transactions ADD COLUMN IF NOT EXISTS receipt_object_key VARCHAR(500)");
                stmt.execute("ALTER TABLE transactions ADD COLUMN IF NOT EXISTS quantity NUMERIC(12, 3)");
                stmt.execute("ALTER TABLE transactions ADD COLUMN IF NOT EXISTS unit_price NUMERIC(19, 4)");
                System.out.println("transactions.receipt_object_key column ensured.");
                
            } catch (Exception e) {
                System.err.println("Failed to run manual schema update: " + e.getMessage());
            }
        };
    }

    /** Same list as ledger's DebtTypeService.DEFAULTS (shared may not depend on ledger). */
    private static final String[][] DEFAULT_DEBT_TYPES = {
            {"Personal", "🤝"},
            {"Bank loan", "🏦"},
            {"Mortgage", "🏠"},
            {"Car loan", "🚗"},
            {"Student loan", "🎓"},
            {"Other", "📄"},
    };

    /**
     * Debt types (V35), ensured here because Flyway does not run on its own.
     * Only adds: a new table and a nullable accounts column. The data steps run
     * once, when the table or the column is first created: each environment gets
     * the default types, and debts that existed before get "Personal". A later
     * restart never re-adds types the user deleted or retypes a debt.
     */
    private static void ensureDebtTypes(Connection conn) {
        try (Statement stmt = conn.createStatement()) {
            boolean tableExisted = exists(conn,
                    "SELECT 1 FROM information_schema.tables WHERE lower(table_name) = 'debt_types'");
            stmt.execute("""
                    CREATE TABLE IF NOT EXISTS debt_types (
                        id UUID PRIMARY KEY,
                        environment_id UUID NOT NULL REFERENCES environments(id) ON DELETE CASCADE,
                        name VARCHAR(60) NOT NULL,
                        emoji VARCHAR(16),
                        sort_order INT NOT NULL DEFAULT 0,
                        created_by_id UUID REFERENCES users(id),
                        updated_by_id UUID REFERENCES users(id),
                        created_at TIMESTAMP NOT NULL DEFAULT NOW(),
                        updated_at TIMESTAMP
                    )
                    """);
            stmt.execute("CREATE UNIQUE INDEX IF NOT EXISTS ux_debt_types_env_name ON debt_types (environment_id, lower(name))");

            boolean columnExisted = exists(conn,
                    "SELECT 1 FROM information_schema.columns WHERE lower(table_name) = 'accounts' AND lower(column_name) = 'debt_type_id'");
            stmt.execute("ALTER TABLE accounts ADD COLUMN IF NOT EXISTS debt_type_id UUID REFERENCES debt_types(id) ON DELETE SET NULL");
            stmt.execute("CREATE INDEX IF NOT EXISTS ix_accounts_debt_type ON accounts (debt_type_id)");
            System.out.println("debt_types table and accounts.debt_type_id column ensured.");

            if (!tableExisted) {
                int order = 1;
                for (String[] type : DEFAULT_DEBT_TYPES) {
                    try (java.sql.PreparedStatement insert = conn.prepareStatement("""
                            INSERT INTO debt_types (id, environment_id, name, emoji, sort_order, created_at, updated_at)
                            SELECT gen_random_uuid(), e.id, ?, ?, ?, NOW(), NOW() FROM environments e
                            WHERE NOT EXISTS (
                                SELECT 1 FROM debt_types d WHERE d.environment_id = e.id AND lower(d.name) = lower(?))
                            """)) {
                        insert.setString(1, type[0]);
                        insert.setString(2, type[1]);
                        insert.setInt(3, order++);
                        insert.setString(4, type[0]);
                        insert.executeUpdate();
                    }
                }
                System.out.println("Default debt types added to every environment.");
            }
            if (!columnExisted) {
                int typed = stmt.executeUpdate("""
                        UPDATE accounts a SET debt_type_id = (
                            SELECT d.id FROM debt_types d
                            WHERE d.environment_id = a.environment_id AND d.name = 'Personal')
                        WHERE a.category = 'LOANS' AND a.debt_type_id IS NULL
                        """);
                System.out.println("Existing debts typed as Personal: " + typed);
            }
        } catch (Exception e) {
            System.out.println("Note: Could not ensure debt types: " + e.getMessage());
        }
    }

    /**
     * Recurring bills and income, once kept only in each browser, and the link from a
     * transaction to the item it pays. Adds a table and a nullable column; no row changes.
     */
    private static void ensureRecurringItems(Connection conn) {
        try (Statement stmt = conn.createStatement()) {
            stmt.execute("""
                    CREATE TABLE IF NOT EXISTS recurring_items (
                        id UUID PRIMARY KEY,
                        environment_id UUID NOT NULL REFERENCES environments(id) ON DELETE CASCADE,
                        name VARCHAR(120) NOT NULL,
                        emoji VARCHAR(16),
                        type VARCHAR(10) NOT NULL DEFAULT 'EXPENSE',
                        merchant_pattern VARCHAR(120),
                        category_id UUID REFERENCES categories(id) ON DELETE SET NULL,
                        account_id UUID REFERENCES accounts(id) ON DELETE SET NULL,
                        amount NUMERIC(38, 2) NOT NULL,
                        amount_mode VARCHAR(10) NOT NULL DEFAULT 'EXACT',
                        amount_min NUMERIC(38, 2),
                        amount_max NUMERIC(38, 2),
                        currency VARCHAR(3) NOT NULL,
                        frequency_unit VARCHAR(10) NOT NULL DEFAULT 'MONTH',
                        frequency_interval INT NOT NULL DEFAULT 1,
                        next_date DATE NOT NULL,
                        auto_review VARCHAR(10) NOT NULL DEFAULT 'NEVER',
                        active BOOLEAN NOT NULL DEFAULT TRUE,
                        notes TEXT,
                        source VARCHAR(10) NOT NULL DEFAULT 'MANUAL',
                        created_by_id UUID REFERENCES users(id),
                        updated_by_id UUID REFERENCES users(id),
                        created_at TIMESTAMP NOT NULL DEFAULT NOW(),
                        updated_at TIMESTAMP
                    )
                    """);
            stmt.execute("CREATE INDEX IF NOT EXISTS ix_recurring_items_env_next ON recurring_items (environment_id, active, next_date)");
            stmt.execute("ALTER TABLE transactions ADD COLUMN IF NOT EXISTS recurring_item_id UUID REFERENCES recurring_items(id) ON DELETE SET NULL");
            stmt.execute("CREATE INDEX IF NOT EXISTS ix_transactions_recurring_item ON transactions (recurring_item_id)");
            System.out.println("recurring_items table and transactions.recurring_item_id column ensured.");
        } catch (Exception e) {
            System.out.println("Note: Could not ensure recurring items: " + e.getMessage());
        }
    }

    /**
     * Platform admin role, verified banks and stores, and the original merchant name on each
     * transaction (V37). Columns only, with defaults; no existing value changes.
     */
    private static void ensureMerchantCatalog(Connection conn) {
        try (Statement stmt = conn.createStatement()) {
            stmt.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS platform_role VARCHAR(16) NOT NULL DEFAULT 'USER'");
            for (String table : new String[]{"stores", "banks"}) {
                stmt.execute("ALTER TABLE " + table + " ADD COLUMN IF NOT EXISTS verified BOOLEAN NOT NULL DEFAULT FALSE");
                stmt.execute("ALTER TABLE " + table + " ADD COLUMN IF NOT EXISTS verified_by UUID REFERENCES users(id) ON DELETE SET NULL");
                stmt.execute("ALTER TABLE " + table + " ADD COLUMN IF NOT EXISTS verified_at TIMESTAMP");
            }
            stmt.execute("ALTER TABLE transactions ADD COLUMN IF NOT EXISTS merchant_raw VARCHAR(255)");
            System.out.println("platform_role, verified catalogue and transactions.merchant_raw columns ensured.");
        } catch (Exception e) {
            System.out.println("Note: Could not ensure merchant catalogue columns: " + e.getMessage());
        }
    }

    /** Reports on catalogue entries and when each entry last changed (V38). Adds only. */
    private static void ensureCatalogReports(Connection conn) {
        try (Statement stmt = conn.createStatement()) {
            stmt.execute("""
                    CREATE TABLE IF NOT EXISTS catalog_reports (
                        id UUID PRIMARY KEY,
                        target_type VARCHAR(10) NOT NULL,
                        target_id UUID NOT NULL,
                        reason VARCHAR(20) NOT NULL,
                        comment VARCHAR(500),
                        suggested_logo_url VARCHAR(512),
                        merchant_raw VARCHAR(255),
                        reported_by UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                        status VARCHAR(10) NOT NULL DEFAULT 'OPEN',
                        resolved_by UUID REFERENCES users(id) ON DELETE SET NULL,
                        resolved_at TIMESTAMP,
                        created_at TIMESTAMP NOT NULL DEFAULT NOW()
                    )
                    """);
            stmt.execute("CREATE INDEX IF NOT EXISTS ix_catalog_reports_status ON catalog_reports (status, created_at)");
            stmt.execute("CREATE INDEX IF NOT EXISTS ix_catalog_reports_target ON catalog_reports (target_type, target_id, status)");
            stmt.execute("ALTER TABLE stores ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP");
            stmt.execute("ALTER TABLE banks ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP");
            System.out.println("catalog_reports table and catalogue updated_at columns ensured.");
        } catch (Exception e) {
            System.out.println("Note: Could not ensure catalog reports: " + e.getMessage());
        }
    }

    private static void ensureMerchantPatterns(Connection conn) {
        try (Statement stmt = conn.createStatement()) {
            stmt.execute("""
                    CREATE TABLE IF NOT EXISTS merchant_patterns (
                        id UUID PRIMARY KEY,
                        store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
                        pattern VARCHAR(120) NOT NULL,
                        country VARCHAR(2),
                        priority INT NOT NULL DEFAULT 0,
                        created_by UUID REFERENCES users(id) ON DELETE SET NULL,
                        created_at TIMESTAMP NOT NULL DEFAULT NOW()
                    )
                    """);
            stmt.execute("CREATE INDEX IF NOT EXISTS ix_merchant_patterns_store ON merchant_patterns (store_id)");
            stmt.execute("CREATE UNIQUE INDEX IF NOT EXISTS ux_merchant_patterns_rule ON merchant_patterns (LOWER(pattern), COALESCE(country, ''))");
            System.out.println("merchant_patterns table ensured.");
        } catch (Exception e) {
            System.out.println("Note: Could not ensure merchant patterns: " + e.getMessage());
        }
    }

    /** V41: receipt lines link to the product catalogue. Nullable or defaulted columns only. */
    private static void ensureReceiptProductLinks(Connection conn) {
        try (Statement stmt = conn.createStatement()) {
            stmt.execute("ALTER TABLE invoice_items ADD COLUMN IF NOT EXISTS transaction_id UUID");
            stmt.execute("ALTER TABLE invoice_items ADD COLUMN IF NOT EXISTS quantity NUMERIC(38, 3)");
            stmt.execute("CREATE INDEX IF NOT EXISTS idx_invoice_items_transaction_id ON invoice_items (transaction_id)");
            stmt.execute("ALTER TABLE product_aliases ADD COLUMN IF NOT EXISTS seen_count INTEGER NOT NULL DEFAULT 0");
            stmt.execute("ALTER TABLE product_aliases ADD COLUMN IF NOT EXISTS last_seen_at TIMESTAMPTZ");
            System.out.println("receipt product link columns ensured.");
        } catch (Exception e) {
            System.out.println("Note: Could not add receipt product link columns: " + e.getMessage());
        }
    }

    private static void ensureCountries(Connection conn) {
        try (Statement stmt = conn.createStatement()) {
            stmt.execute("""
                    CREATE TABLE IF NOT EXISTS countries (
                        code VARCHAR(2) PRIMARY KEY,
                        name VARCHAR(80) NOT NULL,
                        currency VARCHAR(3),
                        created_by UUID REFERENCES users(id) ON DELETE SET NULL,
                        created_at TIMESTAMP NOT NULL DEFAULT NOW()
                    )
                    """);
            System.out.println("countries table ensured.");
        } catch (Exception e) {
            System.out.println("Note: Could not ensure countries: " + e.getMessage());
        }
    }

    private static void ensurePlatformSettings(Connection conn) {
        try (Statement stmt = conn.createStatement()) {
            stmt.execute("CREATE TABLE IF NOT EXISTS platform_settings ("
                    + "setting_key VARCHAR(80) PRIMARY KEY, "
                    + "setting_value VARCHAR(255) NOT NULL, "
                    + "updated_by UUID REFERENCES users(id) ON DELETE SET NULL, "
                    + "updated_at TIMESTAMP NOT NULL DEFAULT NOW())");
            System.out.println("platform_settings table ensured.");
        } catch (Exception e) {
            System.out.println("Note: Could not ensure platform_settings: " + e.getMessage());
        }
    }

    private static boolean exists(Connection conn, String sql) throws java.sql.SQLException {
        try (Statement stmt = conn.createStatement(); java.sql.ResultSet rows = stmt.executeQuery(sql)) {
            return rows.next();
        }
    }
}
