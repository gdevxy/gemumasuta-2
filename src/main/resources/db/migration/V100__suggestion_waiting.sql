CREATE SCHEMA suggestion;

CREATE TABLE suggestion.waiting (
    id          UUID        NOT NULL PRIMARY KEY,
    owner_id    UUID        NOT NULL,
    campaign_id UUID,
    session_id  UUID,
    kind        TEXT        NOT NULL,
    game        TEXT        NOT NULL,
    title       TEXT        NOT NULL,
    assistant   TEXT        NOT NULL,
    arrived_at  TIMESTAMPTZ NOT NULL,
    content     JSONB       NOT NULL,
    names       TEXT[]      NOT NULL,
    people      INTEGER     NOT NULL,
    secrets     INTEGER     NOT NULL,
    scenes      INTEGER     NOT NULL,
    length      INTEGER     NOT NULL,
    fingerprint TEXT        NOT NULL,
    additions   TEXT[]      NOT NULL DEFAULT '{}',
    version     BIGINT      NOT NULL,
    UNIQUE (owner_id, fingerprint)
);
CREATE INDEX waiting_by_campaign_idx ON suggestion.waiting (campaign_id);
CREATE INDEX waiting_by_session_idx ON suggestion.waiting (session_id);
