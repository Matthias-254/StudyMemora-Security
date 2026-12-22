-- Alleen de standaard voor nieuwe sets wijzigt. Bestaande keuzes blijven behouden.
ALTER TABLE studymemora.flashcard_sets ALTER COLUMN is_public SET DEFAULT 0;
