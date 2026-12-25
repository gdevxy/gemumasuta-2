CREATE SCHEMA world;

CREATE TABLE world.campaign (
    id       UUID   NOT NULL PRIMARY KEY,
    gm_id    UUID   NOT NULL,
    game     TEXT   NOT NULL,
    position BIGINT GENERATED ALWAYS AS IDENTITY,
    version  BIGINT NOT NULL,
    content  JSONB  NOT NULL
);
CREATE INDEX campaign_by_gm_idx ON world.campaign (gm_id, position);

CREATE TABLE world.person (
    id          UUID   NOT NULL PRIMARY KEY,
    campaign_id UUID   NOT NULL REFERENCES world.campaign (id) ON DELETE CASCADE,
    gm_id       UUID   NOT NULL,
    position    BIGINT GENERATED ALWAYS AS IDENTITY,
    version     BIGINT NOT NULL DEFAULT 0,
    content     JSONB  NOT NULL
);
CREATE INDEX person_by_campaign_idx ON world.person (campaign_id, position);

CREATE TABLE world.secret (
    id          UUID   NOT NULL PRIMARY KEY,
    campaign_id UUID   NOT NULL REFERENCES world.campaign (id) ON DELETE CASCADE,
    gm_id       UUID   NOT NULL,
    position    BIGINT GENERATED ALWAYS AS IDENTITY,
    content     JSONB  NOT NULL
);
CREATE INDEX secret_by_campaign_idx ON world.secret (campaign_id, position);

CREATE TABLE world.fact (
    id          UUID   NOT NULL PRIMARY KEY,
    campaign_id UUID   NOT NULL REFERENCES world.campaign (id) ON DELETE CASCADE,
    gm_id       UUID   NOT NULL,
    position    BIGINT GENERATED ALWAYS AS IDENTITY,
    content     JSONB  NOT NULL
);
CREATE INDEX fact_by_campaign_idx ON world.fact (campaign_id, position);
