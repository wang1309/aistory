-- Moderation Hits: metadata for blocked generation requests (no prompt content).
-- Anonymous-friendly (user_uuid / visitor_id nullable).
--
-- Apply via: Supabase SQL Editor, or `psql`, or `drizzle-kit push`.
-- Idempotent (IF NOT EXISTS) so it is safe to run multiple times.
CREATE TABLE IF NOT EXISTS "sg_moderation_hits" (
	"id" integer GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1) PRIMARY KEY,
	"created_at" timestamp with time zone NOT NULL DEFAULT now(),
	"user_uuid" varchar(255),
	"visitor_id" varchar(255),
	"route" varchar(255) NOT NULL,
	"categories" jsonb NOT NULL DEFAULT '[]'::jsonb,
	"locale" varchar(20)
);
CREATE INDEX IF NOT EXISTS "sg_moderation_hits_created_at_idx" ON "sg_moderation_hits" ("created_at");
CREATE INDEX IF NOT EXISTS "sg_moderation_hits_user_created_idx" ON "sg_moderation_hits" ("user_uuid", "created_at");
CREATE INDEX IF NOT EXISTS "sg_moderation_hits_visitor_created_idx" ON "sg_moderation_hits" ("visitor_id", "created_at");
CREATE INDEX IF NOT EXISTS "sg_moderation_hits_route_created_idx" ON "sg_moderation_hits" ("route", "created_at");
