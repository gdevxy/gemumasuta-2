ALTER TABLE suggestion.waiting
    ADD COLUMN changes INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN about   TEXT[]  NOT NULL DEFAULT '{}';
