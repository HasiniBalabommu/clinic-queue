ALTER TABLE "appointments" ADD COLUMN "here_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "staff" ADD COLUMN "pending" boolean DEFAULT false NOT NULL;