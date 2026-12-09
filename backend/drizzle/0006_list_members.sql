CREATE TABLE "recipe_list_member" (
	"list_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"role" text DEFAULT 'viewer' NOT NULL,
	"joined_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "recipe_list_member_list_id_user_id_pk" PRIMARY KEY("list_id","user_id")
);
--> statement-breakpoint
ALTER TABLE "recipe_list_member" ADD CONSTRAINT "recipe_list_member_list_id_recipe_list_id_fk" FOREIGN KEY ("list_id") REFERENCES "public"."recipe_list"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recipe_list_member" ADD CONSTRAINT "recipe_list_member_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "recipe_list_member_user_id_idx" ON "recipe_list_member" USING btree ("user_id");