CREATE TABLE script.pin (
    id          UUID   NOT NULL PRIMARY KEY,
    owner_id    UUID   NOT NULL,
    campaign_id UUID   NOT NULL,
    book_id     UUID   NOT NULL,
    page        INTEGER NOT NULL,
    title       TEXT   NOT NULL,
    position    BIGINT GENERATED ALWAYS AS IDENTITY,
    UNIQUE (campaign_id, book_id, page)
);
CREATE INDEX pin_by_book_idx ON script.pin (book_id);
