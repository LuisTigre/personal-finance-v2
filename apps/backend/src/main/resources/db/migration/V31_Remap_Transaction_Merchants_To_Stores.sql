-- One-time remap: transaction merchant text -> canonical stores.
-- Does not delete transactions, invoices, or store rows.
-- Idempotent: already-canonical names and existing invoices are updated in place.

CREATE TEMP TABLE remap_hits AS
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
        WHEN normalized.norm ~ '(^| )(lidl|lidle)( |$)' THEN 'lidl'
        WHEN normalized.norm ~ '(^| )(zabka|jab)( |$)' THEN 'zabka'
        WHEN normalized.norm ~ '(^| )spar( |$)' THEN 'spar'
        WHEN normalized.norm ~ '(^| )biedronka( |$)' THEN 'biedronka'
        WHEN normalized.norm ~ '(^| )google( |$)' THEN 'google'
        ELSE NULL
    END AS store_external_id
FROM normalized
WHERE CASE
        WHEN normalized.norm ~ '(^| )(lidl|lidle)( |$)' THEN 'lidl'
        WHEN normalized.norm ~ '(^| )(zabka|jab)( |$)' THEN 'zabka'
        WHEN normalized.norm ~ '(^| )spar( |$)' THEN 'spar'
        WHEN normalized.norm ~ '(^| )biedronka( |$)' THEN 'biedronka'
        WHEN normalized.norm ~ '(^| )google( |$)' THEN 'google'
        ELSE NULL
    END IS NOT NULL;

UPDATE transactions t
SET merchant = s.full_name,
    updated_at = now()
FROM remap_hits h
JOIN stores s ON s.external_id = h.store_external_id
WHERE t.id = h.id
  AND t.merchant IS DISTINCT FROM s.full_name;

UPDATE invoices i
SET store_id = s.id
FROM remap_hits h
JOIN stores s ON s.external_id = h.store_external_id
WHERE i.transaction_id = h.id
  AND i.store_id IS DISTINCT FROM s.id;

INSERT INTO invoices (id, environment_id, store_id, transaction_id, created_at)
SELECT gen_random_uuid(), h.environment_id, s.id, h.id, now()
FROM remap_hits h
JOIN stores s ON s.external_id = h.store_external_id
WHERE NOT EXISTS (
    SELECT 1 FROM invoices i WHERE i.transaction_id = h.id
);

INSERT INTO store_aliases (id, store_id, raw_name)
SELECT gen_random_uuid(), s.id, alias.raw_name
FROM (VALUES
    ('lidl', 'Lidle'),
    ('lidl', 'LIDL'),
    ('zabka', 'Zabka'),
    ('zabka', 'Sklep Żabka'),
    ('zabka', 'Sklep "Żabka" 23947'),
    ('zabka', 'ZABKA Z7180 K.2'),
    ('spar', 'SPAR / INTERSPAR'),
    ('spar', 'XS MARKET Sp. z o.o. Supermarket SPAR'),
    ('biedronka', 'BIEDRONKA'),
    ('google', 'Google play')
) AS alias(store_external_id, raw_name)
JOIN stores s ON s.external_id = alias.store_external_id
WHERE NOT EXISTS (
    SELECT 1 FROM store_aliases a WHERE lower(a.raw_name) = lower(alias.raw_name)
)
AND lower(s.full_name) IS DISTINCT FROM lower(alias.raw_name);

DROP TABLE remap_hits;
