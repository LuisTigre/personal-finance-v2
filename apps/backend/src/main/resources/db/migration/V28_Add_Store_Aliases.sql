-- Raw receipt and merchant spellings that point at one canonical store.
-- product_aliases stays the line-item catalog map and is not reused here.

CREATE TABLE IF NOT EXISTS store_aliases (
    id         UUID         NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    store_id   UUID         NOT NULL REFERENCES stores (id),
    raw_name   VARCHAR(255) NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_store_aliases_raw_name_ci ON store_aliases (lower(raw_name));
CREATE INDEX IF NOT EXISTS idx_store_aliases_store_id ON store_aliases (store_id);
