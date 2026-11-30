-- Transport is chosen each way (S5-03). The single choice and note given
-- before apply to both directions, so no answer is lost.
ALTER TABLE "registration"
  ADD COLUMN "transportThere" "transport_choice",
  ADD COLUMN "transportThereNote" VARCHAR(500) NOT NULL DEFAULT '',
  ADD COLUMN "transportBack" "transport_choice",
  ADD COLUMN "transportBackNote" VARCHAR(500) NOT NULL DEFAULT '';

UPDATE "registration"
SET "transportThere" = "transport",
    "transportThereNote" = "transportNote",
    "transportBack" = "transport",
    "transportBackNote" = "transportNote";

ALTER TABLE "registration"
  DROP COLUMN "transport",
  DROP COLUMN "transportNote";
