-- Files of pictures that are gone, until they are gone from the storage too.
-- Whoever was still writing one when its picture went may finish afterwards, so it is only forgotten once that is over.
CREATE TABLE illustration.discarded (
    picture_id       UUID        NOT NULL PRIMARY KEY,
    may_arrive_until TIMESTAMPTZ NOT NULL
);
