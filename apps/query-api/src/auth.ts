import { AppError, verifyServiceToken } from '@map/core';

export type AuthContext = {
  readonly tenantId: string;
  readonly userId: string;
  readonly groupIds: readonly string[];
  readonly roles: readonly string[];
};

function unauthenticated(detail: string): AppError {
  return new AppError({
    status: 401,
    code: 'unauthenticated',
    title: 'Unauthorized',
    detail,
  });
}

function forbidden(detail: string): AppError {
  return new AppError({ status: 403, code: 'forbidden', title: 'Forbidden', detail });
}

/**
 * Authentifiziert Query-Requests per Service-Token (HS256-JWT) mit Tenant-Bindung
 * (`tid`) und Rollenprüfung (`query:read`). Fehlende/ungültige Tokens → 401,
 * fehlende Rolle oder Workspace-Konflikt → 403 (fail-closed).
 */
export function authenticateQueryRequest(input: {
  authorization: string | undefined;
  workspaceHeader?: string | undefined;
  tokenSecret: string;
  now?: Date;
}): AuthContext {
  const header = input.authorization;
  if (header === undefined || !header.startsWith('Bearer ')) {
    throw unauthenticated('A Bearer service token is required.');
  }
  const token = header.slice('Bearer '.length).trim();
  const verified = verifyServiceToken(token, input.tokenSecret, {
    ...(input.now === undefined ? {} : { now: input.now }),
  });
  if (!verified.ok) {
    throw unauthenticated(`Invalid service token (${verified.reason}).`);
  }
  if (!verified.claims.roles.includes('query:read')) {
    throw forbidden('Token is missing required role query:read.');
  }
  if (
    input.workspaceHeader !== undefined &&
    input.workspaceHeader !== '' &&
    input.workspaceHeader !== verified.claims.tid
  ) {
    throw forbidden('Token is not bound to the requested workspace.');
  }
  return {
    tenantId: verified.claims.tid,
    userId: verified.claims.sub,
    groupIds: verified.claims.groups,
    roles: verified.claims.roles,
  };
}
