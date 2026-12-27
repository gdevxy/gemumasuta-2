CREATE TABLE bookshelf.page (
    file_id UUID       NOT NULL REFERENCES bookshelf.file (id) ON DELETE CASCADE,
    number  INTEGER    NOT NULL,
    printed TEXT,
    letters INTEGER    NOT NULL,
    words   TEXT[]     NOT NULL,
    spots   SMALLINT[] NOT NULL,
    PRIMARY KEY (file_id, number)
);

-- "search" also contains the id of the file, so that the index finds the passages of one shelf without looking at all others.
CREATE TABLE bookshelf.passage (
    id       UUID       NOT NULL PRIMARY KEY,
    file_id  UUID       NOT NULL,
    page     INTEGER    NOT NULL,
    position INTEGER    NOT NULL,
    kind     TEXT       NOT NULL,
    heading  TEXT       NOT NULL,
    path     TEXT[]     NOT NULL,
    starts   BOOLEAN    NOT NULL,
    listing  BOOLEAN    NOT NULL,
    text     TEXT       NOT NULL,
    cells    JSONB,
    spot     SMALLINT[] NOT NULL,
    title    TSVECTOR   NOT NULL,
    search   TSVECTOR   NOT NULL,
    FOREIGN KEY (file_id, page) REFERENCES bookshelf.page (file_id, number) ON DELETE CASCADE
);
CREATE INDEX passage_by_page_idx ON bookshelf.passage (file_id, page, position);
CREATE INDEX passage_search_idx ON bookshelf.passage USING gin (search);

-- Every different word of a file, to find what somebody meant. "word" is without accents, "shown" with them.
CREATE TABLE bookshelf.word (
    file_id UUID NOT NULL REFERENCES bookshelf.file (id) ON DELETE CASCADE,
    word    TEXT COLLATE "C" NOT NULL,
    shown   TEXT NOT NULL,
    PRIMARY KEY (file_id, word)
);
