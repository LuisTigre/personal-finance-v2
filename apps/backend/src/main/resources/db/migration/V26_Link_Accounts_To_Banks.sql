-- Fill accounts.bank_id from the free-text provider when it matches one of
-- the six seeded banks. Unmatched providers stay null. provider is kept.

UPDATE accounts AS a
SET bank_id = b.id
FROM banks AS b
WHERE a.bank_id IS NULL
  AND b.external_id = 'millennium-bcp'
  AND (
    lower(trim(a.provider)) IN ('millennium-bcp', 'millennium bcp', 'bcp')
    OR lower(a.provider) LIKE '%millennium bcp%'
    OR lower(a.provider) LIKE '%millennium-bcp%'
  );

UPDATE accounts AS a
SET bank_id = b.id
FROM banks AS b
WHERE a.bank_id IS NULL
  AND b.external_id = 'millennium'
  AND (
    lower(trim(a.provider)) IN ('millennium', 'bank millennium')
    OR (
      lower(a.provider) LIKE '%millennium%'
      AND lower(a.provider) NOT LIKE '%bcp%'
    )
  );

UPDATE accounts AS a
SET bank_id = b.id
FROM banks AS b
WHERE a.bank_id IS NULL
  AND b.external_id = 'pko-bp'
  AND (
    lower(trim(a.provider)) IN ('pko-bp', 'pko', 'pko bp', 'pko bank polski')
    OR lower(a.provider) LIKE '%pko%'
  );

UPDATE accounts AS a
SET bank_id = b.id
FROM banks AS b
WHERE a.bank_id IS NULL
  AND b.external_id = 'pekao'
  AND (
    lower(trim(a.provider)) IN ('pekao', 'bank pekao')
    OR lower(a.provider) LIKE '%pekao%'
  );

UPDATE accounts AS a
SET bank_id = b.id
FROM banks AS b
WHERE a.bank_id IS NULL
  AND b.external_id = 'mbank'
  AND lower(a.provider) LIKE '%mbank%';

UPDATE accounts AS a
SET bank_id = b.id
FROM banks AS b
WHERE a.bank_id IS NULL
  AND b.external_id = 'ing'
  AND (
    lower(trim(a.provider)) IN ('ing', 'ing bank śląski', 'ing bank slaski')
    OR lower(a.provider) LIKE '%ing bank%'
    OR lower(trim(a.provider)) = 'ing'
  );
