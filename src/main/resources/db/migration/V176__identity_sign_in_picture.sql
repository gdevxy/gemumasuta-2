CREATE TABLE identity.sign_in_picture (
    account_id UUID  NOT NULL,
    provider   TEXT  NOT NULL,
    id         UUID  NOT NULL UNIQUE,
    content    BYTEA NOT NULL,
    PRIMARY KEY (account_id, provider),
    FOREIGN KEY (account_id, provider) REFERENCES identity.external_identity (account_id, provider) ON DELETE CASCADE
);

-- The way to sign in whose picture is shown. Without one, or once the picture is gone, the initials are.
ALTER TABLE identity.account
    ADD COLUMN picture TEXT,
    ADD CONSTRAINT account_picture_exists FOREIGN KEY (id, picture)
        REFERENCES identity.sign_in_picture (account_id, provider) ON DELETE SET NULL (picture);
