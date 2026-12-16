-- Receipt lines point at the shared product catalogue.
-- invoice_items.transaction_id: the receipt line (a child transaction) the purchase came from,
--   so a line is linked once and re-itemising a receipt replaces its links.
-- invoice_items.quantity: how many were bought, for price per unit.
-- product_aliases.seen_count / last_seen_at: how often a receipt text was seen, so admins
--   link the most common texts first. Counts only, no user or payment data.
ALTER TABLE invoice_items ADD COLUMN IF NOT EXISTS transaction_id UUID;
ALTER TABLE invoice_items ADD COLUMN IF NOT EXISTS quantity NUMERIC(38, 3);
CREATE INDEX IF NOT EXISTS idx_invoice_items_transaction_id ON invoice_items (transaction_id);

ALTER TABLE product_aliases ADD COLUMN IF NOT EXISTS seen_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE product_aliases ADD COLUMN IF NOT EXISTS last_seen_at TIMESTAMPTZ;
