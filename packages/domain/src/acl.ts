export const ACL_STATUSES = ['valid', 'partial', 'missing', 'stale'] as const;
export type AclStatus = (typeof ACL_STATUSES)[number];

export type AclResource = {
  readonly tenantId: string;
  readonly aclStatus: AclStatus;
  readonly allowedPrincipals: readonly string[];
  readonly deniedPrincipals: readonly string[];
};

export type AccessContext = {
  readonly tenantId: string;
  readonly principalSet: ReadonlySet<string>;
};

export type AccessDecision = {
  readonly allowed: boolean;
  readonly reason:
    | 'allowed'
    | 'tenant_mismatch'
    | 'acl_not_valid'
    | 'no_principals'
    | 'explicit_deny'
    | 'not_in_allowed_principals';
};

export const EVERYONE_PRINCIPAL = 'everyone';

/**
 * Baut die effektive Principal-Menge eines Nutzers: Benutzer-ID, Gruppen-IDs und
 * die öffentliche `everyone`-Kennung (nur für explizit öffentliche Quellen).
 */
export function buildPrincipalSet(input: {
  userId: string;
  groupIds?: Iterable<string>;
  includeEveryone?: boolean;
}): ReadonlySet<string> {
  const principals = new Set<string>([input.userId]);
  for (const groupId of input.groupIds ?? []) {
    if (groupId.trim() !== '') {
      principals.add(groupId);
    }
  }
  if (input.includeEveryone !== false) {
    principals.add(EVERYONE_PRINCIPAL);
  }
  return principals;
}

/**
 * Fail-Closed-ACL-Bewertung gemäß H3.2/H4.4:
 * - Mandant muss übereinstimmen.
 * - Nur `acl_status=valid` ist abfragbar.
 * - Ohne erlaubte Principals wird nichts freigegeben.
 * - Explizite Deny-Einträge gewinnen immer.
 */
export function evaluateAcl(resource: AclResource, context: AccessContext): AccessDecision {
  if (resource.tenantId !== context.tenantId) {
    return { allowed: false, reason: 'tenant_mismatch' };
  }
  if (resource.aclStatus !== 'valid') {
    return { allowed: false, reason: 'acl_not_valid' };
  }
  if (resource.allowedPrincipals.length === 0) {
    return { allowed: false, reason: 'no_principals' };
  }
  for (const principal of resource.deniedPrincipals) {
    if (context.principalSet.has(principal)) {
      return { allowed: false, reason: 'explicit_deny' };
    }
  }
  for (const principal of resource.allowedPrincipals) {
    if (context.principalSet.has(principal)) {
      return { allowed: true, reason: 'allowed' };
    }
  }
  return { allowed: false, reason: 'not_in_allowed_principals' };
}

/** Filtert Ressourcen anhand derselben Fail-Closed-Regeln. */
export function filterAuthorized<T extends AclResource>(
  resources: readonly T[],
  context: AccessContext,
): T[] {
  return resources.filter((resource) => evaluateAcl(resource, context).allowed);
}
