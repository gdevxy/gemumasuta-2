CREATE SCHEMA illustration;

CREATE TABLE illustration.picture (
    id          UUID PRIMARY KEY,
    campaign_id UUID NOT NULL,
    owner_id    UUID NOT NULL,
    media_type  TEXT NOT NULL CHECK (media_type IN ('image/webp', 'image/png', 'image/jpeg')),
    created_at  TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);
CREATE INDEX picture_campaign_idx ON illustration.picture (campaign_id);

CREATE TABLE illustration.painting_allowance (
    owner_id  UUID NOT NULL,
    day       DATE NOT NULL,
    paintings INT NOT NULL,
    PRIMARY KEY (owner_id, day)
);
