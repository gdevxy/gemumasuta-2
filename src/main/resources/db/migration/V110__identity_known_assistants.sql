-- Assistants no longer register themselves, they are known by the address of the document they publish.
-- Their connections go with them, and have to be made once more.
DELETE FROM identity.assistant_registration;
ALTER TABLE identity.assistant_registration DROP COLUMN was_connected;
