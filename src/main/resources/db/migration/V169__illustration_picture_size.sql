-- In bytes, as stored. Unknown for pictures from before, and for those that the version before still adds.
ALTER TABLE illustration.picture ADD COLUMN size BIGINT;
CREATE INDEX picture_owner_idx ON illustration.picture (owner_id);
