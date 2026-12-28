-- Accounts that are gone, until what was still running for them at that moment is cleaned up too.
CREATE TABLE identity.removed_account (
    id         UUID PRIMARY KEY,
    removed_at TIMESTAMPTZ NOT NULL
);

-- From now on an event that everybody dealt with is deleted, because it can name a game master who left.
DELETE FROM event_publication WHERE completion_date IS NOT NULL;
