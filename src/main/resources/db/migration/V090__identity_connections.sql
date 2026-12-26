-- An assistant reuses its registration, so one that was ever connected is kept after the connection ended.
CREATE TABLE identity.assistant_registration (
    id            UUID PRIMARY KEY,
    client_id     TEXT NOT NULL UNIQUE,
    name          TEXT NOT NULL,
    redirect_uris JSONB NOT NULL,
    was_connected BOOLEAN NOT NULL DEFAULT false,
    created_at    TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- One row from the question to the end of the connection. Codes and tokens are stored as hashes only.
CREATE TABLE identity.connection (
    id                 UUID PRIMARY KEY,
    account_id         UUID NOT NULL REFERENCES identity.account (id) ON DELETE CASCADE,
    registration_id    UUID NOT NULL REFERENCES identity.assistant_registration (id) ON DELETE CASCADE,
    redirect_uri       TEXT NOT NULL,
    code_challenge     TEXT NOT NULL,
    state              TEXT,
    assistant_state    TEXT,
    code_hash          TEXT,
    code_expires_at    TIMESTAMP WITH TIME ZONE,
    code_used          BOOLEAN NOT NULL DEFAULT false,
    access_hash        TEXT,
    access_expires_at  TIMESTAMP WITH TIME ZONE,
    refresh_hash       TEXT,
    refresh_expires_at TIMESTAMP WITH TIME ZONE,
    version            INT NOT NULL DEFAULT 0,
    created_at         TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    last_used_at       TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX connection_state_idx ON identity.connection (state);
CREATE UNIQUE INDEX connection_code_idx ON identity.connection (code_hash);
CREATE UNIQUE INDEX connection_access_idx ON identity.connection (access_hash);
CREATE UNIQUE INDEX connection_refresh_idx ON identity.connection (refresh_hash);
CREATE INDEX connection_account_idx ON identity.connection (account_id);
CREATE INDEX connection_registration_idx ON identity.connection (registration_id);

CREATE TABLE identity.spent_refresh_token (
    hash          TEXT PRIMARY KEY,
    connection_id UUID NOT NULL REFERENCES identity.connection (id) ON DELETE CASCADE,
    expires_at    TIMESTAMP WITH TIME ZONE NOT NULL
);
CREATE INDEX spent_refresh_token_connection_idx ON identity.spent_refresh_token (connection_id);
