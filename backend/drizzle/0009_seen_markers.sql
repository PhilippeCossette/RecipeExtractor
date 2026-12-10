CREATE TABLE "recipe_list_seen" (
	"list_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"seen_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "recipe_list_seen_list_id_user_id_pk" PRIMARY KEY("list_id","user_id")
);
--> statement-breakpoint
ALTER TABLE "household_member" ADD COLUMN "cart_seen_at" timestamp;--> statement-breakpoint
ALTER TABLE "recipe_list_seen" ADD CONSTRAINT "recipe_list_seen_list_id_recipe_list_id_fk" FOREIGN KEY ("list_id") REFERENCES "public"."recipe_list"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recipe_list_seen" ADD CONSTRAINT "recipe_list_seen_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;