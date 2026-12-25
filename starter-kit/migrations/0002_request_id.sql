-- 0002: make logging a swim safe to repeat.
--
-- A phone on a weak signal sends the same message twice. Without a key the
-- second copy becomes a second swim. With a unique request_id the database
-- refuses it, and the store answers with the swim it already has.
--
-- The table may already hold rows, so the column arrives in three steps:
-- add it empty, fill the old rows, and only then forbid it from being empty.

ALTER TABLE swims ADD COLUMN request_id text;

UPDATE swims SET request_id = 'before-0002-' || id WHERE request_id IS NULL;

ALTER TABLE swims ALTER COLUMN request_id SET NOT NULL;

ALTER TABLE swims ADD CONSTRAINT swims_request_id_key UNIQUE (request_id);
