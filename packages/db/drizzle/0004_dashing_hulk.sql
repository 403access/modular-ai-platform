CREATE TABLE "feedback" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"query_log_id" varchar(64) NOT NULL,
	"user_id" text NOT NULL,
	"rating" varchar(8) NOT NULL,
	"comment" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "query_log" (
	"id" varchar(64) PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"query_hash" varchar(64) NOT NULL,
	"query_type" varchar(32),
	"filters" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"answer_mode" varchar(16) NOT NULL,
	"status" varchar(32) NOT NULL,
	"status_detail" text,
	"latency_ms" integer DEFAULT 0 NOT NULL,
	"token_usage" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"model_route" varchar(128) NOT NULL,
	"citation_ids" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"retrieval" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"trace_id" varchar(64) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "feedback" ADD CONSTRAINT "feedback_query_log_id_query_log_id_fk" FOREIGN KEY ("query_log_id") REFERENCES "public"."query_log"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "feedback_tenant_query_idx" ON "feedback" USING btree ("tenant_id","query_log_id");--> statement-breakpoint
CREATE INDEX "feedback_query_idx" ON "feedback" USING btree ("query_log_id");--> statement-breakpoint
CREATE INDEX "query_log_tenant_created_idx" ON "query_log" USING btree ("tenant_id","created_at");--> statement-breakpoint
CREATE INDEX "query_log_tenant_user_idx" ON "query_log" USING btree ("tenant_id","user_id");--> statement-breakpoint
CREATE INDEX "query_log_trace_idx" ON "query_log" USING btree ("trace_id");--> statement-breakpoint
CREATE INDEX "chunks_embedding_hnsw_idx" ON "chunks" USING hnsw ("embedding" vector_cosine_ops);