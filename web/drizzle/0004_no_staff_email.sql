ALTER TABLE "staff" DROP CONSTRAINT "staff_email_unique";--> statement-breakpoint
ALTER TABLE "staff" ALTER COLUMN "user_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "staff" DROP COLUMN "email";--> statement-breakpoint
ALTER TABLE "staff" DROP COLUMN "pending";