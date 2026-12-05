-- Accepted public requests counted by the rate limits (#559).

-- CreateTable
CREATE TABLE "rate_limit_hit" (
    "id" UUID NOT NULL,
    "key" VARCHAR(100) NOT NULL,
    "at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "rate_limit_hit_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "rate_limit_hit_key_at_idx" ON "rate_limit_hit"("key", "at");

-- CreateIndex
CREATE INDEX "rate_limit_hit_at_idx" ON "rate_limit_hit"("at");

