-- Add masked_number to accounts table
ALTER TABLE accounts ADD COLUMN IF NOT EXISTS masked_number VARCHAR(4);

-- Add new columns to transactions table
ALTER TABLE transactions 
ADD COLUMN merchant VARCHAR(120) NULL,
ADD COLUMN is_itemized BOOLEAN NOT NULL DEFAULT FALSE;

-- Create index for is_itemized
CREATE INDEX idx_transactions_is_itemized ON transactions(is_itemized);

-- Create transaction_items table
CREATE TABLE transaction_items (
    id UUID PRIMARY KEY,
    transaction_id UUID NOT NULL,
    name VARCHAR(120) NOT NULL,
    category VARCHAR(60) NOT NULL,
    amount NUMERIC(38,2) NOT NULL,
    note VARCHAR(255) NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_transaction_items_transaction_id FOREIGN KEY (transaction_id) 
        REFERENCES transactions(id) ON DELETE CASCADE
);

-- Create index for transaction_id in items table
CREATE INDEX idx_transaction_items_transaction_id ON transaction_items(transaction_id);

-- Add account type and category columns to accounts table
ALTER TABLE accounts
ADD COLUMN account_type VARCHAR(50) NOT NULL DEFAULT 'CHECKING',
ADD COLUMN category VARCHAR(50) NOT NULL DEFAULT 'DEPOSITORY';

-- Add parent_category_id column to categories table for subcategory hierarchy
ALTER TABLE categories ADD COLUMN IF NOT EXISTS parent_category_id UUID;

-- Add foreign key constraint for parent_category_id
ALTER TABLE categories 
ADD CONSTRAINT fk_categories_parent_category_id FOREIGN KEY (parent_category_id) 
    REFERENCES categories(id) ON DELETE CASCADE;

-- Create index for parent_category_id for efficient queries
CREATE INDEX IF NOT EXISTS idx_categories_parent_category_id ON categories(parent_category_id);

-- Add soft-delete support for categories referenced by transactions or budgets
ALTER TABLE categories ADD COLUMN IF NOT EXISTS active BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE categories ADD COLUMN IF NOT EXISTS archived_at TIMESTAMP WITH TIME ZONE;

-- Mark categories that are recurring/automatic deductions
ALTER TABLE categories ADD COLUMN IF NOT EXISTS is_recurring BOOLEAN NOT NULL DEFAULT FALSE;
