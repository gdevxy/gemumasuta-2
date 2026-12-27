-- Whoever finishes an upload has a turn that has to be renewed, so that nobody waits long for a process that is gone.
ALTER TABLE bookshelf.upload
    DROP COLUMN finishing_since,
    ADD COLUMN finishing_turn UUID,
    ADD COLUMN finishing_expires TIMESTAMPTZ;

-- Answers whoever finishes an upload again because the first answer was lost.
ALTER TABLE bookshelf.book ADD COLUMN upload_id UUID UNIQUE;
