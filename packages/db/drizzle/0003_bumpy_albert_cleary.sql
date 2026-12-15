CREATE TABLE "pipeline_runs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"pipeline_id" uuid,
	"pipeline_version_id" varchar(128) NOT NULL,
	"source_id" uuid,
	"external_id" text NOT NULL,
	"document_id" uuid,
	"status" varchar(16) NOT NULL,
	"error_class" varchar(64),
	"error_message" text,
	"parser" varchar(64),
	"chunk_count" integer DEFAULT 0 NOT NULL,
	"token_count" integer DEFAULT 0 NOT NULL,
	"duration_ms" integer DEFAULT 0 NOT NULL,
	"started_at" timestamp with time zone NOT NULL,
	"completed_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "chunks" ADD COLUMN "search_vector" "tsvector" GENERATED ALWAYS AS (to_tsvector('simple', "text")) STORED;--> statement-breakpoint
CREATE INDEX "pipeline_runs_tenant_pipeline_idx" ON "pipeline_runs" USING btree ("tenant_id","pipeline_id","completed_at");--> statement-breakpoint
CREATE INDEX "pipeline_runs_source_idx" ON "pipeline_runs" USING btree ("source_id");--> statement-breakpoint
CREATE INDEX "chunks_search_vector_idx" ON "chunks" USING gin ("search_vector");