import { z } from 'zod';

export const MemberRoleSchema = z.enum(['admin', 'builder', 'auditor', 'query']);
export type MemberRoleContract = z.infer<typeof MemberRoleSchema>;

export const WorkspaceMemberSchema = z.object({
  id: z.string().uuid(),
  principal: z.string().min(1),
  role: MemberRoleSchema,
  createdAt: z.string().datetime(),
});
export type WorkspaceMemberContract = z.infer<typeof WorkspaceMemberSchema>;

export const WorkspaceMemberListSchema = z.object({
  items: z.array(WorkspaceMemberSchema),
});
export type WorkspaceMemberList = z.infer<typeof WorkspaceMemberListSchema>;

export const CreateWorkspaceMemberRequestSchema = z
  .object({
    principal: z.string().trim().min(1).max(200),
    role: MemberRoleSchema.default('query'),
  })
  .strict();
export type CreateWorkspaceMemberRequest = z.infer<typeof CreateWorkspaceMemberRequestSchema>;
