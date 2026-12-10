-- Real banks, stores, products, catalog items, and receipt aliases.
-- Inserts only. No existing table is altered.
-- logo_url is set only where this repo already has the logo file.
-- shelf_price and barcode are omitted: no verified list price or EAN was available,
-- and a guessed value would not be a real observation.
-- confidence is left null: these aliases are curated mappings, not an AI score.

-- primary_color / secondary_color:
-- millennium-bcp #cd0067 / #ffffff (published Millennium bcp magenta and white)
-- millennium #bd004f / #ffffff (fills in public/bank-logos/millennium.svg)
-- pko-bp #054c8e / #ffffff
-- pekao #d71920 / #000000 (Pekao logo manual, Pantone 2035 and process black)
-- mbank #ae0000 / #efcf5f
-- ing #ff6200 / #000066 (ING orange and ING logo blue)
INSERT INTO banks (external_id, full_name, acronym, swift_bic, country, primary_color, secondary_color, logo_url)
VALUES
    ('millennium-bcp', 'Millennium bcp', 'BCP', 'BCOMPTPL', 'PT', '#cd0067', '#ffffff', NULL),
    ('millennium', 'Bank Millennium', 'BM', 'BIGBPLPWXXX', 'PL', '#bd004f', '#ffffff', '/bank-logos/millennium.svg'),
    ('pko-bp', 'PKO Bank Polski', 'PKO', 'BPKOPLPW', 'PL', '#054c8e', '#ffffff', NULL),
    ('pekao', 'Bank Pekao', 'Pekao', 'PKOPPLPW', 'PL', '#d71920', '#000000', NULL),
    ('mbank', 'mBank', 'mBank', 'BREXPLPWMBK', 'PL', '#ae0000', '#efcf5f', NULL),
    ('ing', 'ING Bank Śląski', 'ING', 'INGBPLPW', 'PL', '#ff6200', '#000066', NULL);

INSERT INTO stores (external_id, full_name, acronym, country, tax_id)
VALUES
    ('biedronka', 'Biedronka', 'BIE', 'PL', '7791011327'),
    ('lidl', 'Lidl', 'LIDL', 'PL', '7811897358'),
    ('zabka', 'Żabka', 'ZAB', 'PL', '5223071241');

INSERT INTO canonical_products (external_id, full_name, country, base_unit, essential)
VALUES
    ('milk', 'Milk', 'PL', 'L', TRUE),
    ('mineral-water', 'Mineral water', 'PL', 'L', TRUE);

INSERT INTO catalog_items (canonical_product_id, brand, package_size, acronym)
SELECT p.id, 'Mlekovita', '1 L', 'MLE'
FROM canonical_products p
WHERE p.external_id = 'milk';

INSERT INTO catalog_items (canonical_product_id, brand, package_size, acronym)
SELECT p.id, 'Pilos', '1 L', 'PIL'
FROM canonical_products p
WHERE p.external_id = 'milk';

INSERT INTO catalog_items (canonical_product_id, brand, package_size, acronym)
SELECT p.id, 'Cisowianka', '1.5 L', 'CIS'
FROM canonical_products p
WHERE p.external_id = 'mineral-water';

INSERT INTO product_aliases (store_id, raw_receipt_text, catalog_item_id, needs_review)
SELECT s.id, 'MLEKOVITA MLEKO 3,2% 1L', c.id, FALSE
FROM stores s
JOIN catalog_items c ON c.brand = 'Mlekovita' AND c.package_size = '1 L'
WHERE s.external_id = 'biedronka';

INSERT INTO product_aliases (store_id, raw_receipt_text, catalog_item_id, needs_review)
SELECT s.id, 'PILOS MLEKO 3,2% 1L', c.id, FALSE
FROM stores s
JOIN catalog_items c ON c.brand = 'Pilos' AND c.package_size = '1 L'
WHERE s.external_id = 'lidl';

INSERT INTO product_aliases (store_id, raw_receipt_text, catalog_item_id, needs_review)
SELECT s.id, 'CISOWIANKA 1,5L', c.id, FALSE
FROM stores s
JOIN catalog_items c ON c.brand = 'Cisowianka' AND c.package_size = '1.5 L'
WHERE s.external_id = 'zabka';
