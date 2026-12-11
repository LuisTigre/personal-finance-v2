-- Santander is no longer in the institution picker. Erste takes its place.
-- Accounts named Erste that were linked to BNP move to the new bank.

INSERT INTO banks (external_id, full_name, country, default_currency, primary_color)
SELECT 'erste', 'Erste', 'AT', 'EUR', '#004F9F'
WHERE NOT EXISTS (SELECT 1 FROM banks WHERE external_id = 'erste');

UPDATE accounts AS a
SET bank_id = b.id,
    provider = 'erste'
FROM banks AS b
WHERE b.external_id = 'erste'
  AND lower(trim(a.name)) = 'erste';

DELETE FROM banks
WHERE external_id = 'santander'
  AND NOT EXISTS (SELECT 1 FROM accounts WHERE bank_id = banks.id);
