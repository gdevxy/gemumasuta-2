ALTER TABLE illustration.picture
    ADD COLUMN person_id   UUID,
    ADD COLUMN replaced_at TIMESTAMP WITH TIME ZONE;

UPDATE illustration.picture
SET person_id = person.id
FROM world.person
WHERE person.content ->> 'portrait' = picture.id::text;

CREATE INDEX picture_person_idx ON illustration.picture (person_id);
CREATE INDEX picture_replaced_idx ON illustration.picture (replaced_at) WHERE replaced_at IS NOT NULL;
