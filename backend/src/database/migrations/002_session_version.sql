-- Veilig opnieuw uitvoerbaar. Bestaande versies blijven intact.
ALTER TABLE studymemora.users
    ADD COLUMN IF NOT EXISTS session_version INT UNSIGNED NOT NULL DEFAULT 1;
