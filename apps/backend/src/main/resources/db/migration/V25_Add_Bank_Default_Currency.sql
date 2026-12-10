-- Default currency for each bank. ISO 4217 codes are three letters (PLN, EUR).
-- Nullable so a bank can be registered before its currency is known.
-- Millennium bcp is the Portuguese bank (country PT), so its currency is EUR.
-- The other seeded banks are Polish.

ALTER TABLE banks
    ADD COLUMN IF NOT EXISTS default_currency CHAR(3);

UPDATE banks SET default_currency = 'EUR' WHERE external_id = 'millennium-bcp';
UPDATE banks SET default_currency = 'PLN' WHERE external_id = 'millennium';
UPDATE banks SET default_currency = 'PLN' WHERE external_id = 'pko-bp';
UPDATE banks SET default_currency = 'PLN' WHERE external_id = 'pekao';
UPDATE banks SET default_currency = 'PLN' WHERE external_id = 'mbank';
UPDATE banks SET default_currency = 'PLN' WHERE external_id = 'ing';
