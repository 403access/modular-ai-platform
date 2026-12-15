import { and, asc, eq } from 'drizzle-orm';
import { createDb, type Database, databaseUrl } from './client';
import { workspaceMembers } from './schema';

export type MemberRole = 'admin' | 'builder' | 'auditor' | 'query';

export type WorkspaceMemberRecord = {
  id: string;
  tenantId: string;
  principal: string;
  role: MemberRole;
  createdAt: string;
};

function mapMember(row: typeof workspaceMembers.$inferSelect): WorkspaceMemberRecord {
  return {
    id: row.id,
    tenantId: row.tenantId,
    principal: row.principal,
    role: row.role as MemberRole,
    createdAt: row.createdAt.toISOString(),
  };
}

export interface MemberRepository {
  list(tenantId: string): Promise<WorkspaceMemberRecord[]>;
  create(input: {
    tenantId: string;
    principal: string;
    role: MemberRole;
  }): Promise<WorkspaceMemberRecord>;
  delete(tenantId: string, memberId: string): Promise<boolean>;
}

export async function listWorkspaceMembers(
  db: Database,
  tenantId: string,
): Promise<WorkspaceMemberRecord[]> {
  const rows = await db
    .select()
    .from(workspaceMembers)
    .where(eq(workspaceMembers.tenantId, tenantId))
    .orderBy(asc(workspaceMembers.principal));
  return rows.map(mapMember);
}

export async function createWorkspaceMember(
  db: Database,
  input: { tenantId: string; principal: string; role: MemberRole },
): Promise<WorkspaceMemberRecord> {
  const [row] = await db
    .insert(workspaceMembers)
    .values({
      tenantId: input.tenantId,
      principal: input.principal,
      role: input.role,
    })
    .returning();
  if (row === undefined) throw new Error('workspace member insert failed');
  return mapMember(row);
}

export async function deleteWorkspaceMember(
  db: Database,
  tenantId: string,
  memberId: string,
): Promise<boolean> {
  const rows = await db
    .delete(workspaceMembers)
    .where(and(eq(workspaceMembers.tenantId, tenantId), eq(workspaceMembers.id, memberId)))
    .returning({ id: workspaceMembers.id });
  return rows.length > 0;
}

export function createDrizzleMemberRepository(url: string = databaseUrl()): MemberRepository {
  const withDb = async <T>(fn: (db: Database) => Promise<T>): Promise<T> => {
    const { db, close } = createDb(url);
    try {
      return await fn(db);
    } finally {
      await close();
    }
  };
  return {
    list: (tenantId) => withDb((db) => listWorkspaceMembers(db, tenantId)),
    create: (input) => withDb((db) => createWorkspaceMember(db, input)),
    delete: (tenantId, memberId) => withDb((db) => deleteWorkspaceMember(db, tenantId, memberId)),
  };
}
