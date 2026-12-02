-- The health note leaves the change history (#561). A change keeps only how
-- the note changed ("added", "changed", "cleared"), never its text, and the
-- note is saved at once instead of waiting for approval.

-- A waiting request that changes the note, made on the registration as it is:
-- the note is saved now, recorded as a change of its own, and the request
-- moves on to the new version so it can still be approved. A request made on
-- an older version can only be rejected; it just loses the text below.
CREATE TEMP TABLE "health_now" AS
SELECT
  c."id" AS "changeId",
  r."id" AS "registrationId",
  r."eventId",
  r."version",
  r."health" AS "original",
  regexp_replace(c."proposal"->'needs'->>'health', '^\s+|\s+$', '', 'g') AS "proposed",
  c."summary"->'original' AS "money"
FROM "registration_change" c
JOIN "registration" r ON r."id" = c."registrationId"
WHERE c."status" = 'pending'
  AND jsonb_typeof(c."proposal"->'needs'->'health') = 'string'
  AND (c."proposal"->>'baseVersion')::int = r."version"
  AND regexp_replace(c."proposal"->'needs'->>'health', '^\s+|\s+$', '', 'g') <> r."health";

UPDATE "registration" r
SET "health" = h."proposed", "version" = r."version" + 1
FROM "health_now" h
WHERE r."id" = h."registrationId";

UPDATE "registration_change" c
SET "proposal" = jsonb_set(c."proposal", '{baseVersion}', to_jsonb(h."version" + 1))
FROM "health_now" h
WHERE c."id" = h."changeId";

INSERT INTO "registration_change"
  ("id", "registrationId", "eventId", "status", "proposal", "summary", "createdAt", "decidedAt")
SELECT
  gen_random_uuid(),
  h."registrationId",
  h."eventId",
  'applied',
  jsonb_build_object(
    'moves', '[]'::jsonb,
    'cancelledTermIds', '[]'::jsonb,
    'baseVersion', h."version"
  ),
  jsonb_build_object(
    'kinds', '["data"]'::jsonb,
    'values', '[]'::jsonb,
    'answers', '[]'::jsonb,
    'needs', 'null'::jsonb,
    'health', CASE
      WHEN h."original" = '' THEN 'added'
      WHEN h."proposed" = '' THEN 'cleared'
      ELSE 'changed'
    END,
    'terms', '[]'::jsonb,
    'original', h."money",
    'proposed', h."money"
  ),
  now(),
  now()
FROM "health_now" h;

DROP TABLE "health_now";

-- Every change records how the note changed. A waiting request never holds
-- it: its note was saved above or can no longer be applied.
UPDATE "registration_change"
SET "summary" = jsonb_set(
  "summary",
  '{health}',
  CASE
    WHEN "status" = 'pending' OR jsonb_typeof("summary"->'needs') <> 'object' THEN 'null'::jsonb
    WHEN coalesce(regexp_replace("summary"->'needs'->'original'->>'health', '^\s+|\s+$', '', 'g'), '')
       = coalesce(regexp_replace("summary"->'needs'->'proposed'->>'health', '^\s+|\s+$', '', 'g'), '')
      THEN 'null'::jsonb
    WHEN coalesce("summary"->'needs'->'original'->>'health', '') ~ '^\s*$' THEN '"added"'::jsonb
    WHEN coalesce("summary"->'needs'->'proposed'->>'health', '') ~ '^\s*$' THEN '"cleared"'::jsonb
    ELSE '"changed"'::jsonb
  END
)
WHERE NOT ("summary" ? 'health');

-- A change of the note alone leaves no transport or diet change behind.
UPDATE "registration_change"
SET "summary" = jsonb_set("summary", '{needs}', 'null'::jsonb)
WHERE jsonb_typeof("summary"->'needs') = 'object'
  AND ("summary"->'needs'->'original') - 'health' = ("summary"->'needs'->'proposed') - 'health';

-- The text itself goes from every summary and proposal.
UPDATE "registration_change"
SET "summary" = "summary" #- '{needs,original,health}' #- '{needs,proposed,health}'
WHERE jsonb_typeof("summary"->'needs') = 'object';

UPDATE "registration_change"
SET "proposal" = "proposal" #- '{needs,health}'
WHERE jsonb_typeof("proposal"->'needs') = 'object';
