CREATE TABLE play.battle_step (
    battle_id UUID NOT NULL REFERENCES play.battle ON DELETE CASCADE,
    version   BIGINT NOT NULL,
    what      TEXT NOT NULL,
    content   JSONB NOT NULL,
    PRIMARY KEY (battle_id, version)
);
