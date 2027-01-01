-- A cover that was on its way when its book went may arrive after the files were deleted, so they are deleted once more when that is over.
ALTER TABLE bookshelf.discarded
    ADD COLUMN deleted          BOOLEAN     NOT NULL DEFAULT false,
    ADD COLUMN may_arrive_until TIMESTAMPTZ NOT NULL DEFAULT now() + interval '1 hour';
