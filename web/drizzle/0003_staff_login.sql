ALTER TABLE "staff" ADD COLUMN "user_id" text;--> statement-breakpoint
ALTER TABLE "staff" ADD CONSTRAINT "staff_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff" ADD CONSTRAINT "staff_user_id_unique" UNIQUE("user_id");--> statement-breakpoint
UPDATE "staff" SET "user_id" = "user"."id" FROM "user" WHERE "user"."email" = "staff"."email";--> statement-breakpoint
DELETE FROM "staff" WHERE "user_id" IS NULL OR "pending";
