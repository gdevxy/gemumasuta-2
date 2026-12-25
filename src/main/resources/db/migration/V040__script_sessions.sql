CREATE SCHEMA script;

CREATE TABLE script.session (
    id          UUID PRIMARY KEY,
    owner_id    UUID NOT NULL,
    campaign_id UUID NOT NULL,
    number      INT NOT NULL,
    content     JSONB NOT NULL,
    version     BIGINT NOT NULL,
    UNIQUE (campaign_id, number)
);

CREATE TABLE script.scene (
    id         UUID PRIMARY KEY,
    owner_id   UUID NOT NULL,
    session_id UUID NOT NULL REFERENCES script.session ON DELETE CASCADE,
    content    JSONB NOT NULL,
    version    BIGINT NOT NULL
);
CREATE INDEX scene_by_session_idx ON script.scene (session_id);
