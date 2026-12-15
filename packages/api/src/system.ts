import { z } from 'zod';

export const CapabilitySchema = z.object({
  id: z.string(),
  label: z.string(),
  status: z.enum(['available', 'planned', 'in_progress']),
  milestone: z.string(),
});
export type Capability = z.infer<typeof CapabilitySchema>;

export const SystemInfoSchema = z.object({
  name: z.string(),
  version: z.string(),
  edition: z.string(),
  apiVersion: z.string(),
  environment: z.string(),
  docsUrl: z.string().url(),
  capabilities: z.array(CapabilitySchema),
});
export type SystemInfo = z.infer<typeof SystemInfoSchema>;
