-- What several game masters may have. It says nothing about who does.
CREATE TABLE bookshelf.file (
    id           UUID        NOT NULL PRIMARY KEY,
    sha256       TEXT        NOT NULL UNIQUE,
    size         BIGINT      NOT NULL,
    pages        INTEGER     NOT NULL,
    bookmarks    JSONB       NOT NULL,
    state        TEXT        NOT NULL,
    read         INTEGER     NOT NULL DEFAULT 0,
    language     TEXT,
    path         JSONB       NOT NULL DEFAULT '[]',
    cover        BOOLEAN,
    given_up     INTEGER     NOT NULL DEFAULT 0,
    attempts     INTEGER     NOT NULL DEFAULT 0,
    turn         UUID,
    turn_began   TIMESTAMPTZ,
    turn_expires TIMESTAMPTZ,
    added_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX file_to_read_idx ON bookshelf.file (added_at) WHERE state = 'READING';

CREATE TABLE bookshelf.book (
    id       UUID        NOT NULL PRIMARY KEY,
    gm_id    UUID        NOT NULL,
    file_id  UUID        NOT NULL REFERENCES bookshelf.file (id),
    game     TEXT        NOT NULL,
    title    TEXT        NOT NULL,
    kind     TEXT        NOT NULL,
    language TEXT,
    place    INTEGER     NOT NULL DEFAULT 1,
    added_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (gm_id, file_id)
);
CREATE INDEX book_by_file_idx ON bookshelf.book (file_id);

-- "known_file" is a stored file with the same fingerprint, which only has to be proven. When it goes, the whole file is wanted.
CREATE TABLE bookshelf.upload (
    id              UUID        NOT NULL PRIMARY KEY,
    gm_id           UUID        NOT NULL,
    file_id         UUID        NOT NULL,
    known_file      UUID        REFERENCES bookshelf.file (id) ON DELETE SET NULL,
    asked_for       INTEGER[]   NOT NULL,
    handle          TEXT,
    sha256          TEXT        NOT NULL,
    size            BIGINT      NOT NULL,
    game            TEXT        NOT NULL,
    title           TEXT        NOT NULL,
    kind            TEXT        NOT NULL,
    language        TEXT,
    began_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    touched_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    finishing_since TIMESTAMPTZ,
    UNIQUE (gm_id, sha256, size)
);
CREATE INDEX upload_by_known_file_idx ON bookshelf.upload (known_file);

CREATE TABLE bookshelf.upload_piece (
    upload_id UUID    NOT NULL REFERENCES bookshelf.upload (id) ON DELETE CASCADE,
    number    INTEGER NOT NULL,
    proof     BOOLEAN NOT NULL,
    PRIMARY KEY (upload_id, number, proof)
);

-- Files nobody has any more, until they are gone from the storage too.
CREATE TABLE bookshelf.discarded (
    file_id UUID NOT NULL PRIMARY KEY,
    handle  TEXT
);
