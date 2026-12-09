CREATE TABLE "cart_check" (
	"household_id" uuid NOT NULL,
	"item_key" text NOT NULL,
	"checked_by" text,
	"checked_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "cart_check_household_id_item_key_pk" PRIMARY KEY("household_id","item_key")
);
--> statement-breakpoint
CREATE TABLE "cart_recipe" (
	"household_id" uuid NOT NULL,
	"recipe_id" uuid NOT NULL,
	"added_by" text,
	"added_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "cart_recipe_household_id_recipe_id_pk" PRIMARY KEY("household_id","recipe_id")
);
--> statement-breakpoint
CREATE TABLE "household" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text DEFAULT 'Home' NOT NULL,
	"invite_token" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "household_invite_token_unique" UNIQUE("invite_token")
);
--> statement-breakpoint
CREATE TABLE "household_member" (
	"household_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"role" text DEFAULT 'member' NOT NULL,
	"joined_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "household_member_household_id_user_id_pk" PRIMARY KEY("household_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "ingredient_alias" (
	"name" text PRIMARY KEY NOT NULL,
	"canonical" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "cart_check" ADD CONSTRAINT "cart_check_household_id_household_id_fk" FOREIGN KEY ("household_id") REFERENCES "public"."household"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cart_check" ADD CONSTRAINT "cart_check_checked_by_user_id_fk" FOREIGN KEY ("checked_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cart_recipe" ADD CONSTRAINT "cart_recipe_household_id_household_id_fk" FOREIGN KEY ("household_id") REFERENCES "public"."household"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cart_recipe" ADD CONSTRAINT "cart_recipe_recipe_id_recipe_id_fk" FOREIGN KEY ("recipe_id") REFERENCES "public"."recipe"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cart_recipe" ADD CONSTRAINT "cart_recipe_added_by_user_id_fk" FOREIGN KEY ("added_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "household_member" ADD CONSTRAINT "household_member_household_id_household_id_fk" FOREIGN KEY ("household_id") REFERENCES "public"."household"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "household_member" ADD CONSTRAINT "household_member_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "cart_recipe_recipe_id_idx" ON "cart_recipe" USING btree ("recipe_id");--> statement-breakpoint
CREATE UNIQUE INDEX "household_member_user_unique" ON "household_member" USING btree ("user_id");