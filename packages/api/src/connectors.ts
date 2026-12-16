import { z } from 'zod';

export const ConnectorCapabilitiesSchema = z.object({
  acl: z.boolean(),
  delta: z.boolean(),
  principals: z.boolean(),
});
export type ConnectorCapabilitiesContract = z.infer<typeof ConnectorCapabilitiesSchema>;

export const ConnectorEditionSchema = z.enum(['community', 'enterprise']);
export const ConnectorMaturitySchema = z.enum(['experimental', 'beta', 'stable']);

export const ConnectorInfoSchema = z.object({
  connectorType: z.string().min(1),
  displayName: z.string().min(1),
  edition: ConnectorEditionSchema.default('community'),
  maturity: ConnectorMaturitySchema.default('stable'),
  documentationUrl: z.string().url().nullable().default(null),
  capabilities: ConnectorCapabilitiesSchema,
});
export type ConnectorInfo = z.infer<typeof ConnectorInfoSchema>;

export const ConnectorListSchema = z.object({
  items: z.array(ConnectorInfoSchema),
});
export type ConnectorList = z.infer<typeof ConnectorListSchema>;

export const SourceSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1),
  connectorType: z.string().min(1),
  config: z.record(z.string(), z.unknown()),
  enabled: z.boolean(),
  hasCursor: z.boolean(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type SourceContract = z.infer<typeof SourceSchema>;

export const SourceListSchema = z.object({
  items: z.array(SourceSchema),
});
export type SourceList = z.infer<typeof SourceListSchema>;

export const CreateSourceRequestSchema = z
  .object({
    name: z.string().trim().min(1).max(200),
    connectorType: z.string().min(1).max(64),
    config: z.record(z.string(), z.unknown()),
    enabled: z.boolean().default(true),
  })
  .strict();
export type CreateSourceRequest = z.infer<typeof CreateSourceRequestSchema>;

export const SourceTestResponseSchema = z.object({
  ok: z.boolean(),
  detail: z.string(),
  issues: z.array(z.string()),
});
export type SourceTestResponse = z.infer<typeof SourceTestResponseSchema>;

export const SyncRunModeSchema = z.enum(['full', 'delta']);
export type SyncRunModeContract = z.infer<typeof SyncRunModeSchema>;

export const StartSyncRequestSchema = z
  .object({
    mode: SyncRunModeSchema.default('delta'),
  })
  .strict();
export type StartSyncRequest = z.infer<typeof StartSyncRequestSchema>;

export const SyncCountersSchema = z.object({
  upsert: z.number().int().min(0),
  acl_changed: z.number().int().min(0),
  deleted: z.number().int().min(0),
  skipped: z.number().int().min(0),
});
export type SyncCountersContract = z.infer<typeof SyncCountersSchema>;

export const AclCoverageSchema = z.object({
  valid: z.number().int().min(0),
  partial: z.number().int().min(0),
  missing: z.number().int().min(0),
  stale: z.number().int().min(0),
});
export type AclCoverageContract = z.infer<typeof AclCoverageSchema>;

export const SyncRunStatusSchema = z.enum([
  'running',
  'completed',
  'completed_with_errors',
  'failed',
]);
export type SyncRunStatusContract = z.infer<typeof SyncRunStatusSchema>;

export const SyncRunSchema = z.object({
  id: z.string().uuid(),
  sourceId: z.string().uuid(),
  connectorType: z.string().min(1),
  mode: SyncRunModeSchema,
  status: SyncRunStatusSchema,
  counters: SyncCountersSchema,
  aclCoverage: AclCoverageSchema,
  error: z.string().nullable(),
  startedAt: z.string().datetime(),
  finishedAt: z.string().datetime().nullable(),
  durationMs: z.number().int().min(0).nullable(),
});
export type SyncRunContract = z.infer<typeof SyncRunSchema>;

export const SyncRunListSchema = z.object({
  items: z.array(SyncRunSchema),
});
export type SyncRunList = z.infer<typeof SyncRunListSchema>;
