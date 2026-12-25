CREATE SCHEMA identity;

CREATE TABLE identity.account (
    id         UUID PRIMARY KEY,
    name       TEXT NOT NULL,
    email      TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

CREATE TABLE identity.external_identity (
    provider   TEXT NOT NULL,
    subject    TEXT NOT NULL,
    account_id UUID NOT NULL REFERENCES identity.account (id) ON DELETE CASCADE,
    PRIMARY KEY (provider, subject)
);
CREATE INDEX external_identity_account_idx ON identity.external_identity (account_id);
