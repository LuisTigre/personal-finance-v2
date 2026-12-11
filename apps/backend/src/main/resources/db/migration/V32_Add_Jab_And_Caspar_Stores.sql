-- Canonical stores for Jab and Caspar, then remap matching transaction merchant text.
-- Does not delete transactions, invoices, or other store rows.

INSERT INTO stores (external_id, full_name, acronym, country)
SELECT 'jab', 'Jab', 'JAB', 'PL'
WHERE NOT EXISTS (SELECT 1 FROM stores WHERE external_id = 'jab');

INSERT INTO stores (external_id, full_name, acronym, country)
SELECT 'caspar', 'Caspar', 'CAS', 'PL'
WHERE NOT EXISTS (SELECT 1 FROM stores WHERE external_id = 'caspar');

DELETE FROM store_aliases a
USING stores s
WHERE a.store_id = s.id
  AND lower(a.raw_name) = 'jab'
  AND s.external_id <> 'jab';

INSERT INTO store_aliases (id, store_id, raw_name)
SELECT gen_random_uuid(), s.id, alias.raw_name
FROM (VALUES
    ('jab', 'JAB'),
    ('jab', 'Jab.'),
    ('caspar', 'CASPAR'),
    ('caspar', 'Kaspar')
) AS alias(store_external_id, raw_name)
JOIN stores s ON s.external_id = alias.store_external_id
WHERE NOT EXISTS (
    SELECT 1 FROM store_aliases a WHERE lower(a.raw_name) = lower(alias.raw_name)
)
AND lower(s.full_name) IS DISTINCT FROM lower(alias.raw_name);

CREATE TEMP TABLE remap_jab_caspar AS
WITH normalized AS (
    SELECT
        t.id,
        t.environment_id,
        t.merchant AS old_merchant,
        btrim(regexp_replace(
            lower(translate(coalesce(t.merchant, ''), 'ŻżŹźÓóĄąĘęĆćŃńŚś', 'ZzzzOoAaEeCcNnSs')),
            '[^a-z0-9]+', ' ', 'g')) AS norm
    FROM transactions t
    WHERE t.merchant IS NOT NULL AND btrim(t.merchant) <> ''
)
SELECT
    normalized.id,
    normalized.environment_id,
    normalized.old_merchant,
    CASE
        WHEN normalized.norm ~ '(^| )jab( |$)' THEN 'jab'
        WHEN normalized.norm ~ '(^| )(caspar|kaspar)( |$)' THEN 'caspar'
        ELSE NULL
    END AS store_external_id
FROM normalized
WHERE CASE
        WHEN normalized.norm ~ '(^| )jab( |$)' THEN 'jab'
        WHEN normalized.norm ~ '(^| )(caspar|kaspar)( |$)' THEN 'caspar'
        ELSE NULL
    END IS NOT NULL;

UPDATE transactions t
SET merchant = s.full_name,
    updated_at = now()
FROM remap_jab_caspar h
JOIN stores s ON s.external_id = h.store_external_id
WHERE t.id = h.id
  AND t.merchant IS DISTINCT FROM s.full_name;

UPDATE invoices i
SET store_id = s.id
FROM remap_jab_caspar h
JOIN stores s ON s.external_id = h.store_external_id
WHERE i.transaction_id = h.id
  AND i.store_id IS DISTINCT FROM s.id;

INSERT INTO invoices (id, environment_id, store_id, transaction_id, created_at)
SELECT gen_random_uuid(), h.environment_id, s.id, h.id, now()
FROM remap_jab_caspar h
JOIN stores s ON s.external_id = h.store_external_id
WHERE NOT EXISTS (
    SELECT 1 FROM invoices i WHERE i.transaction_id = h.id
);

DROP TABLE remap_jab_caspar;
