CREATE SCHEMA assistant;

CREATE TABLE assistant.daily_usage (
    gm_id UUID    NOT NULL,
    day   DATE    NOT NULL,
    used  INTEGER NOT NULL CHECK (used >= 0),
    PRIMARY KEY (gm_id, day)
);
