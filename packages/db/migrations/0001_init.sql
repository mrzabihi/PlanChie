CREATE TABLE "otp_challenge" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"identifier_hash" text NOT NULL,
	"channel" text NOT NULL,
	"otp_hash" text NOT NULL,
	"attempts" bigint DEFAULT 0 NOT NULL,
	"max_attempts" bigint DEFAULT 5 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"consumed_at" timestamp with time zone,
	CONSTRAINT "otp_channel_chk" CHECK ("otp_challenge"."channel" IN ('sms', 'email')),
	CONSTRAINT "otp_attempts_chk" CHECK ("otp_challenge"."attempts" <= "otp_challenge"."max_attempts")
);
--> statement-breakpoint
CREATE TABLE "session" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"session_hash" text NOT NULL,
	"user_agent" text,
	"ip_hash" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"revoked_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "user" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"phone_hash" text,
	"phone_enc" text,
	"email" text,
	"display_name" text,
	"status" text DEFAULT 'active' NOT NULL,
	"locale" text DEFAULT 'fa-IR' NOT NULL,
	"taste_consent" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	CONSTRAINT "user_status_chk" CHECK ("user"."status" IN ('active', 'suspended', 'deleted')),
	CONSTRAINT "user_identifier_chk" CHECK ("user"."phone_hash" IS NOT NULL OR "user"."email" IS NOT NULL)
);
--> statement-breakpoint
CREATE TABLE "user_preference" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"budget_band" text,
	"distance_band" text,
	"worlds" text[],
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "plan" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"host_id" uuid NOT NULL,
	"title" text NOT NULL,
	"description" text,
	"world" text,
	"tags" text[],
	"delivery_mode" text DEFAULT 'onsite' NOT NULL,
	"visibility" text DEFAULT 'public' NOT NULL,
	"price_model" text DEFAULT 'free' NOT NULL,
	"join_policy" text DEFAULT 'open' NOT NULL,
	"host_model" text DEFAULT 'individual' NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"capacity" integer,
	"capacity_unlimited_confirmed_by" uuid,
	"seats_taken" integer DEFAULT 0 NOT NULL,
	"timezone" text DEFAULT 'Asia/Tehran' NOT NULL,
	"starts_at" timestamp with time zone,
	"ends_at" timestamp with time zone,
	"show_participants" boolean DEFAULT false NOT NULL,
	"age_policy" jsonb,
	"accessibility" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	CONSTRAINT "plan_delivery_chk" CHECK ("plan"."delivery_mode" IN ('onsite', 'online', 'hybrid')),
	CONSTRAINT "plan_visibility_chk" CHECK ("plan"."visibility" IN ('public', 'private')),
	CONSTRAINT "plan_price_chk" CHECK ("plan"."price_model" IN ('free', 'paid')),
	CONSTRAINT "plan_join_chk" CHECK ("plan"."join_policy" IN ('open', 'approval', 'invite_only')),
	CONSTRAINT "plan_host_chk" CHECK ("plan"."host_model" IN ('individual', 'organizer', 'organization')),
	CONSTRAINT "plan_status_chk" CHECK ("plan"."status" IN ('draft', 'pending_review', 'published', 'rejected', 'full', 'in_progress', 'completed', 'cancelled', 'archived')),
	CONSTRAINT "plan_capacity_chk" CHECK ("plan"."capacity" IS NULL OR "plan"."capacity" > 0),
	CONSTRAINT "plan_seats_nonneg_chk" CHECK ("plan"."seats_taken" >= 0),
	CONSTRAINT "plan_seats_within_capacity_chk" CHECK ("plan"."capacity" IS NULL OR "plan"."seats_taken" <= "plan"."capacity"),
	CONSTRAINT "plan_paid_unlimited_confirmed_chk" CHECK (NOT ("plan"."price_model" = 'paid' AND "plan"."capacity" IS NULL) OR "plan"."capacity_unlimited_confirmed_by" IS NOT NULL)
);
--> statement-breakpoint
CREATE TABLE "plan_location" (
	"plan_id" uuid PRIMARY KEY NOT NULL,
	"address_exact" text,
	"address_band" text,
	"lat" numeric(9, 6),
	"lng" numeric(9, 6),
	"venue_name" text
);
--> statement-breakpoint
CREATE TABLE "plan_stop" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"plan_id" uuid NOT NULL,
	"order_index" integer DEFAULT 0 NOT NULL,
	"title" text NOT NULL,
	"description" text,
	"starts_at" timestamp with time zone,
	"duration_minutes" integer
);
--> statement-breakpoint
CREATE TABLE "price_tier" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"plan_id" uuid NOT NULL,
	"name" text NOT NULL,
	"amount" bigint NOT NULL,
	"currency" text DEFAULT 'IRR' NOT NULL,
	"capacity_allocation" integer,
	"description" text,
	"order_index" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "price_tier_amount_chk" CHECK ("price_tier"."amount" >= 0)
);
--> statement-breakpoint
CREATE TABLE "invitation" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"plan_id" uuid NOT NULL,
	"created_by" uuid NOT NULL,
	"token_hash" text NOT NULL,
	"scope" text DEFAULT 'join' NOT NULL,
	"max_uses" integer DEFAULT 1 NOT NULL,
	"uses_count" integer DEFAULT 0 NOT NULL,
	"expires_at" timestamp with time zone,
	"revoked_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "invitation_scope_chk" CHECK ("invitation"."scope" IN ('view_only', 'join', 'join_and_pay', 'host_assigned')),
	CONSTRAINT "invitation_uses_chk" CHECK ("invitation"."uses_count" <= "invitation"."max_uses")
);
--> statement-breakpoint
CREATE TABLE "invite_session" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"invitation_id" uuid NOT NULL,
	"plan_id" uuid NOT NULL,
	"session_hash" text NOT NULL,
	"scope" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"revoked_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "plan_membership" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"plan_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"role" text DEFAULT 'participant' NOT NULL,
	"status" text DEFAULT 'requested' NOT NULL,
	"source" text DEFAULT 'open' NOT NULL,
	"comped_reason" text,
	"order_id" uuid,
	"joined_at" timestamp with time zone DEFAULT now() NOT NULL,
	"cancelled_at" timestamp with time zone,
	CONSTRAINT "membership_status_chk" CHECK ("plan_membership"."status" IN ('requested', 'approved', 'confirmed', 'checked_in', 'attended', 'no_show', 'cancelled', 'refunded', 'rejected', 'withdrawn', 'expired')),
	CONSTRAINT "membership_source_chk" CHECK ("plan_membership"."source" IN ('open', 'approval', 'invitation', 'host_assigned', 'comped')),
	CONSTRAINT "membership_comped_reason_chk" CHECK ("plan_membership"."source" <> 'comped' OR "plan_membership"."comped_reason" IS NOT NULL)
);
--> statement-breakpoint
CREATE TABLE "order" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"plan_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"price_tier_id" uuid,
	"status" text DEFAULT 'created' NOT NULL,
	"amount" bigint NOT NULL,
	"currency" text DEFAULT 'IRR' NOT NULL,
	"fee_amount" bigint DEFAULT 0 NOT NULL,
	"tax_amount" bigint DEFAULT 0 NOT NULL,
	"idempotency_key" text NOT NULL,
	"hold_expires_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "order_status_chk" CHECK ("order"."status" IN ('created', 'held', 'awaiting_payment', 'paid', 'fulfilled', 'failed', 'expired', 'cancelled', 'reconciliation_required', 'refunded', 'partially_refunded')),
	CONSTRAINT "order_amount_chk" CHECK ("order"."amount" >= 0)
);
--> statement-breakpoint
CREATE TABLE "payment" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"amount" bigint NOT NULL,
	"currency" text DEFAULT 'IRR' NOT NULL,
	"provider" text NOT NULL,
	"provider_reference" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"verified_at" timestamp with time zone,
	"refunded_amount" bigint DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "payment_amount_chk" CHECK ("payment"."amount" >= 0)
);
--> statement-breakpoint
CREATE TABLE "ticket" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_id" uuid,
	"membership_id" uuid NOT NULL,
	"credential_hash" text NOT NULL,
	"signed_credential" text NOT NULL,
	"status" text DEFAULT 'issued' NOT NULL,
	"issued_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "audit_log" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "audit_log_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"actor_id" uuid,
	"action" text NOT NULL,
	"entity_type" text NOT NULL,
	"entity_id" uuid,
	"before" jsonb,
	"after" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "session" ADD CONSTRAINT "session_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_preference" ADD CONSTRAINT "user_preference_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plan" ADD CONSTRAINT "plan_host_id_user_id_fk" FOREIGN KEY ("host_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plan" ADD CONSTRAINT "plan_capacity_unlimited_confirmed_by_user_id_fk" FOREIGN KEY ("capacity_unlimited_confirmed_by") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plan_location" ADD CONSTRAINT "plan_location_plan_id_plan_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."plan"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plan_stop" ADD CONSTRAINT "plan_stop_plan_id_plan_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."plan"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "price_tier" ADD CONSTRAINT "price_tier_plan_id_plan_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."plan"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invitation" ADD CONSTRAINT "invitation_plan_id_plan_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."plan"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invitation" ADD CONSTRAINT "invitation_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invite_session" ADD CONSTRAINT "invite_session_invitation_id_invitation_id_fk" FOREIGN KEY ("invitation_id") REFERENCES "public"."invitation"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invite_session" ADD CONSTRAINT "invite_session_plan_id_plan_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."plan"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plan_membership" ADD CONSTRAINT "plan_membership_plan_id_plan_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."plan"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plan_membership" ADD CONSTRAINT "plan_membership_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order" ADD CONSTRAINT "order_plan_id_plan_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."plan"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order" ADD CONSTRAINT "order_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment" ADD CONSTRAINT "payment_order_id_order_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."order"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment" ADD CONSTRAINT "payment_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ticket" ADD CONSTRAINT "ticket_order_id_order_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."order"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit_log" ADD CONSTRAINT "audit_log_actor_id_user_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "otp_identifier_idx" ON "otp_challenge" USING btree ("identifier_hash");--> statement-breakpoint
CREATE UNIQUE INDEX "session_hash_uq" ON "session" USING btree ("session_hash");--> statement-breakpoint
CREATE INDEX "session_user_idx" ON "session" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "user_phone_hash_uq" ON "user" USING btree ("phone_hash");--> statement-breakpoint
CREATE UNIQUE INDEX "user_email_uq" ON "user" USING btree ("email");--> statement-breakpoint
CREATE INDEX "plan_public_published_idx" ON "plan" USING btree ("starts_at") WHERE "plan"."visibility" = 'public' AND "plan"."status" = 'published' AND "plan"."deleted_at" IS NULL;--> statement-breakpoint
CREATE INDEX "plan_host_idx" ON "plan" USING btree ("host_id");--> statement-breakpoint
CREATE INDEX "plan_stop_plan_idx" ON "plan_stop" USING btree ("plan_id","order_index");--> statement-breakpoint
CREATE UNIQUE INDEX "price_tier_id_plan_uq" ON "price_tier" USING btree ("id","plan_id");--> statement-breakpoint
CREATE UNIQUE INDEX "invitation_token_uq" ON "invitation" USING btree ("token_hash");--> statement-breakpoint
CREATE INDEX "invitation_plan_idx" ON "invitation" USING btree ("plan_id");--> statement-breakpoint
CREATE UNIQUE INDEX "invite_session_hash_uq" ON "invite_session" USING btree ("session_hash");--> statement-breakpoint
CREATE INDEX "invite_session_plan_idx" ON "invite_session" USING btree ("plan_id") WHERE "invite_session"."revoked_at" IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "membership_one_active" ON "plan_membership" USING btree ("plan_id","user_id") WHERE "plan_membership"."status" NOT IN ('cancelled','refunded','rejected','withdrawn','expired');--> statement-breakpoint
CREATE INDEX "membership_plan_idx" ON "plan_membership" USING btree ("plan_id");--> statement-breakpoint
CREATE INDEX "membership_user_idx" ON "plan_membership" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "order_idempotency_uq" ON "order" USING btree ("idempotency_key");--> statement-breakpoint
CREATE INDEX "order_user_idx" ON "order" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "order_plan_status_idx" ON "order" USING btree ("plan_id","status");--> statement-breakpoint
CREATE INDEX "order_live_holds_idx" ON "order" USING btree ("plan_id","hold_expires_at") WHERE "order"."status" IN ('held','awaiting_payment','reconciliation_required');--> statement-breakpoint
CREATE UNIQUE INDEX "payment_provider_ref_uq" ON "payment" USING btree ("provider_reference");--> statement-breakpoint
CREATE INDEX "payment_order_idx" ON "payment" USING btree ("order_id");--> statement-breakpoint
CREATE UNIQUE INDEX "ticket_membership_uq" ON "ticket" USING btree ("membership_id");--> statement-breakpoint
CREATE UNIQUE INDEX "ticket_credential_hash_uq" ON "ticket" USING btree ("credential_hash");--> statement-breakpoint
CREATE INDEX "audit_entity_idx" ON "audit_log" USING btree ("entity_type","entity_id");--> statement-breakpoint
CREATE INDEX "audit_created_idx" ON "audit_log" USING btree ("created_at");