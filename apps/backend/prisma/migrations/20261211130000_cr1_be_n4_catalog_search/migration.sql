-- The public catalog searches names and places ignoring diacritics and sorts
-- with the Czech ICU collation ("cs-x-icu", shipped with PostgreSQL).
CREATE EXTENSION IF NOT EXISTS unaccent;
