package com.tigtech.persfinance.shared.infrastructure;

import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import javax.sql.DataSource;
import java.sql.Connection;
import java.sql.Statement;

@Configuration
public class DbInitConfig {

    @Bean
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
}
