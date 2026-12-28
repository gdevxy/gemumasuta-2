-- Null for evenings from before anybody took note.
ALTER TABLE play.evening ADD COLUMN last_played_at TIMESTAMPTZ;
CREATE INDEX evening_by_owner_idx ON play.evening (owner_id);
