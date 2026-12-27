CREATE SCHEMA bookshelf;

CREATE EXTENSION IF NOT EXISTS unaccent;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- "en" keeps every word, because "Will" and "Down" can be names of rules. "en_asked" drops the small words of a question.
DO $$
DECLARE
    language RECORD;
BEGIN
    FOR language IN
        SELECT * FROM (VALUES ('en', 'english'), ('fr', 'french'), ('de', 'german'), ('it', 'italian'),
                              ('es', 'spanish'), ('pt', 'portuguese'), ('nl', 'dutch')) AS known (code, name)
    LOOP
        EXECUTE format('CREATE TEXT SEARCH DICTIONARY bookshelf.%I (TEMPLATE = pg_catalog.snowball, Language = %L)',
                       language.code || '_stem', language.name);
        EXECUTE format('CREATE TEXT SEARCH DICTIONARY bookshelf.%I (TEMPLATE = pg_catalog.simple, StopWords = %L, Accept = false)',
                       language.code || '_small', language.name);
        EXECUTE format('CREATE TEXT SEARCH CONFIGURATION bookshelf.%I (COPY = pg_catalog.%I)', language.code, language.name);
        EXECUTE format('ALTER TEXT SEARCH CONFIGURATION bookshelf.%I ALTER MAPPING FOR asciiword, word, asciihword, hword, hword_asciipart, hword_part WITH unaccent, bookshelf.%I',
                       language.code, language.code || '_stem');
        EXECUTE format('CREATE TEXT SEARCH CONFIGURATION bookshelf.%I (COPY = bookshelf.%I)', language.code || '_asked', language.code);
        EXECUTE format('ALTER TEXT SEARCH CONFIGURATION bookshelf.%I ALTER MAPPING FOR asciiword, word, asciihword, hword, hword_asciipart, hword_part WITH bookshelf.%I, unaccent, bookshelf.%I',
                       language.code || '_asked', language.code || '_small', language.code || '_stem');
    END LOOP;
END
$$;

CREATE TEXT SEARCH CONFIGURATION bookshelf.plain (COPY = pg_catalog.simple);
ALTER TEXT SEARCH CONFIGURATION bookshelf.plain
    ALTER MAPPING FOR asciiword, word, asciihword, hword, hword_asciipart, hword_part WITH unaccent, pg_catalog.simple;
CREATE TEXT SEARCH CONFIGURATION bookshelf.plain_asked (COPY = bookshelf.plain);
