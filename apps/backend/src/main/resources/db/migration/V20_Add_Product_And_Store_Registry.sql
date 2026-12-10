-- Canonical products, stores, and the catalog link between them.
-- shelf_price is the list price of a catalog item at a store.
-- paid_price is the amount paid on one invoice line.
-- Savings are shelf_price minus paid_price at query time and are not stored.

CREATE TABLE IF NOT EXISTS canonical_products (
    id               UUID         NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    external_id      VARCHAR(64)  NOT NULL UNIQUE,
    full_name        VARCHAR(255) NOT NULL,
    acronym          VARCHAR(32),
    country          CHAR(2),
    primary_color    VARCHAR(7),
    secondary_color  VARCHAR(7),
    logo_url         VARCHAR(512),
    base_unit        VARCHAR(8)   NOT NULL,
    essential        BOOLEAN      NOT NULL DEFAULT FALSE,
    CONSTRAINT chk_canonical_products_base_unit CHECK (base_unit IN ('KG', 'L', 'UNIT'))
);

CREATE TABLE IF NOT EXISTS catalog_items (
    id                    UUID         NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    canonical_product_id  UUID         NOT NULL REFERENCES canonical_products (id),
    brand                 VARCHAR(255),
    acronym               VARCHAR(32),
    package_size          VARCHAR(64),
    barcode               VARCHAR(64)
);

CREATE INDEX IF NOT EXISTS idx_catalog_items_product_id ON catalog_items (canonical_product_id);

CREATE TABLE IF NOT EXISTS stores (
    id               UUID         NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    external_id      VARCHAR(64)  NOT NULL UNIQUE,
    full_name        VARCHAR(255) NOT NULL,
    acronym          VARCHAR(32),
    country          CHAR(2),
    tax_id           VARCHAR(32)  UNIQUE,
    primary_color    VARCHAR(7),
    secondary_color  VARCHAR(7),
    logo_url         VARCHAR(512)
);

CREATE TABLE IF NOT EXISTS product_aliases (
    id                UUID          NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    store_id          UUID          NOT NULL REFERENCES stores (id),
    raw_receipt_text  VARCHAR(512)  NOT NULL,
    catalog_item_id   UUID          REFERENCES catalog_items (id),
    confidence        NUMERIC(6, 5),
    needs_review      BOOLEAN       NOT NULL DEFAULT FALSE,
    CONSTRAINT uq_product_aliases_store_text UNIQUE (store_id, raw_receipt_text)
);

CREATE INDEX IF NOT EXISTS idx_product_aliases_catalog_item_id ON product_aliases (catalog_item_id);

CREATE TABLE IF NOT EXISTS store_catalog_prices (
    store_id         UUID           NOT NULL REFERENCES stores (id),
    catalog_item_id  UUID           NOT NULL REFERENCES catalog_items (id),
    shelf_price      NUMERIC(38, 2) NOT NULL,
    PRIMARY KEY (store_id, catalog_item_id)
);

CREATE TABLE IF NOT EXISTS invoices (
    id              UUID        NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    environment_id  UUID        NOT NULL REFERENCES environments (id),
    store_id        UUID        REFERENCES stores (id),
    transaction_id  UUID        REFERENCES transactions (id),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_invoices_environment_id ON invoices (environment_id);
CREATE INDEX IF NOT EXISTS idx_invoices_store_id ON invoices (store_id);

CREATE TABLE IF NOT EXISTS invoice_items (
    id               UUID           NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    invoice_id       UUID           NOT NULL REFERENCES invoices (id),
    catalog_item_id  UUID           REFERENCES catalog_items (id),
    paid_price       NUMERIC(38, 2) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_invoice_items_invoice_id ON invoice_items (invoice_id);
CREATE INDEX IF NOT EXISTS idx_invoice_items_catalog_item_id ON invoice_items (catalog_item_id);
