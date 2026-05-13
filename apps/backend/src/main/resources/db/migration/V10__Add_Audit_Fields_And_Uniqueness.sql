-- Add audit fields to accounts
ALTER TABLE accounts ADD COLUMN created_by_id UUID;
ALTER TABLE accounts ADD COLUMN updated_by_id UUID;

-- Add audit fields and timestamps to categories
ALTER TABLE categories ADD COLUMN created_by_id UUID;
ALTER TABLE categories ADD COLUMN updated_by_id UUID;
ALTER TABLE categories ADD COLUMN created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE categories ADD COLUMN updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP;

-- Add updated_by to transactions
ALTER TABLE transactions ADD COLUMN updated_by_id UUID;

-- Add foreign key constraints
ALTER TABLE accounts ADD CONSTRAINT fk_accounts_created_by FOREIGN KEY (created_by_id) REFERENCES users(id);
ALTER TABLE accounts ADD CONSTRAINT fk_accounts_updated_by FOREIGN KEY (updated_by_id) REFERENCES users(id);
ALTER TABLE categories ADD CONSTRAINT fk_categories_created_by FOREIGN KEY (created_by_id) REFERENCES users(id);
ALTER TABLE categories ADD CONSTRAINT fk_categories_updated_by FOREIGN KEY (updated_by_id) REFERENCES users(id);
ALTER TABLE transactions ADD CONSTRAINT fk_transactions_updated_by FOREIGN KEY (updated_by_id) REFERENCES users(id);
