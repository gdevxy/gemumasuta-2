-- The version before stores neither of the three, so there is a default, and a missing name stands for the one of the account.
ALTER TABLE identity.external_identity
    ADD COLUMN name         TEXT,
    ADD COLUMN email        TEXT,
    ADD COLUMN connected_at TIMESTAMPTZ NOT NULL DEFAULT now();

UPDATE identity.external_identity way
SET name = account.name, email = account.email, connected_at = account.created_at
FROM identity.account account
WHERE account.id = way.account_id;

ALTER TABLE identity.external_identity ADD CONSTRAINT external_identity_one_of_each_kind UNIQUE (account_id, provider);
-- The constraint has an index that begins with the account, too.
DROP INDEX identity.external_identity_account_idx;
