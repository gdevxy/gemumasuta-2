CREATE SCHEMA play;

CREATE TABLE play.evening (
    id          UUID PRIMARY KEY,
    owner_id    UUID NOT NULL,
    campaign_id UUID NOT NULL,
    session_id  UUID NOT NULL UNIQUE,
    content     JSONB NOT NULL,
    version     BIGINT NOT NULL
);
CREATE INDEX evening_by_campaign_idx ON play.evening (campaign_id);

CREATE TABLE play.battle (
    id         UUID PRIMARY KEY,
    owner_id   UUID NOT NULL,
    evening_id UUID NOT NULL REFERENCES play.evening ON DELETE CASCADE,
    table_code TEXT NOT NULL UNIQUE,
    ended      BOOLEAN NOT NULL,
    content    JSONB NOT NULL,
    version    BIGINT NOT NULL
);
CREATE UNIQUE INDEX one_running_battle_per_evening_idx ON play.battle (evening_id) WHERE NOT ended;
