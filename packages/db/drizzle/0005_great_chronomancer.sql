CREATE TABLE "workspace_members" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"principal" text NOT NULL,
	"role" varchar(16) DEFAULT 'query' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "workspace_members" ADD CONSTRAINT "workspace_members_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "workspace_members_tenant_principal_uq" ON "workspace_members" USING btree ("tenant_id","principal");--> statement-breakpoint
CREATE INDEX "workspace_members_tenant_idx" ON "workspace_members" USING btree ("tenant_id");