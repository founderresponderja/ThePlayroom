CREATE TABLE IF NOT EXISTS "user_blocks" (
  "blocker_id" integer NOT NULL REFERENCES "users"("id"),
  "blocked_id" integer NOT NULL REFERENCES "users"("id"),
  "reason" text,
  "created_at" timestamp DEFAULT now() NOT NULL,
  CONSTRAINT "user_blocks_pk" PRIMARY KEY ("blocker_id", "blocked_id"),
  CONSTRAINT "user_blocks_no_self_block" CHECK ("blocker_id" <> "blocked_id")
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "user_blocks_blocker_idx" ON "user_blocks" ("blocker_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "user_blocks_blocked_idx" ON "user_blocks" ("blocked_id");
