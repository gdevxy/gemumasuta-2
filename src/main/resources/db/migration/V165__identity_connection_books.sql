-- Whoever was connected before was let into stories only, so nobody has it until the game master gives it.
ALTER TABLE identity.connection ADD COLUMN books BOOLEAN NOT NULL DEFAULT false;
