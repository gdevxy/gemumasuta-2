CREATE SCHEMA provider;

-- The key is encrypted, and opens only for this game master and provider.
CREATE TABLE provider.api_key (
    gm_id    UUID NOT NULL,
    provider TEXT NOT NULL,
    sealed   BYTEA NOT NULL,
    added_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    PRIMARY KEY (gm_id, provider)
);

CREATE TABLE provider.wish (
    gm_id    UUID NOT NULL,
    job      TEXT NOT NULL,
    provider TEXT NOT NULL,
    PRIMARY KEY (gm_id, job)
);
