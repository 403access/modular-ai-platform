import { describe, expect, test } from 'bun:test';
import {
  buildPrincipalSet,
  evaluateAcl,
  extractCitationMarkers,
  filterAuthorized,
  orderPipelineNodes,
  validateCitations,
  validatePipelineSpec,
} from '../src';

const principalContext = (userId: string, groupIds: string[] = [], tenantId = 't1') => ({
  tenantId,
  principalSet: buildPrincipalSet({ userId, groupIds }),
});

describe('ACL evaluation (fail-closed)', () => {
  const base = {
    tenantId: 't1',
    aclStatus: 'valid' as const,
    allowedPrincipals: ['user:alice', 'group:legal'],
    deniedPrincipals: [] as string[],
  };

  test('allows direct user and group principals', () => {
    expect(evaluateAcl(base, principalContext('user:alice'))).toEqual({
      allowed: true,
      reason: 'allowed',
    });
    expect(evaluateAcl(base, principalContext('user:bob', ['group:legal']))).toEqual({
      allowed: true,
      reason: 'allowed',
    });
  });

  test('denies users outside allowed principals', () => {
    expect(evaluateAcl(base, principalContext('user:bob'))).toEqual({
      allowed: false,
      reason: 'not_in_allowed_principals',
    });
  });

  test('explicit deny wins over allow', () => {
    const resource = { ...base, deniedPrincipals: ['user:alice'] };
    expect(evaluateAcl(resource, principalContext('user:alice'))).toEqual({
      allowed: false,
      reason: 'explicit_deny',
    });
  });

  test('missing, partial or stale ACLs never allow access', () => {
    for (const status of ['partial', 'missing', 'stale'] as const) {
      expect(evaluateAcl({ ...base, aclStatus: status }, principalContext('user:alice'))).toEqual({
        allowed: false,
        reason: 'acl_not_valid',
      });
    }
  });

  test('tenant mismatch and empty allowed list are denied', () => {
    expect(evaluateAcl(base, principalContext('user:alice', [], 't2')).reason).toBe(
      'tenant_mismatch',
    );
    expect(
      evaluateAcl({ ...base, allowedPrincipals: [] }, principalContext('user:alice')).reason,
    ).toBe('no_principals');
  });

  test('filters a mixed resource list', () => {
    const resources = [
      { ...base, id: 'doc-public', allowedPrincipals: ['everyone'] },
      { ...base, id: 'doc-alice' },
      { ...base, id: 'doc-partial', aclStatus: 'partial' as const },
      { ...base, id: 'doc-bob', allowedPrincipals: ['user:bob'] },
    ];
    expect(
      filterAuthorized(resources, principalContext('user:alice')).map((item) => item.id),
    ).toEqual(['doc-public', 'doc-alice']);
  });
});

describe('citation validation', () => {
  const chunks = [
    {
      index: 1,
      chunkId: 'chk_1',
      documentId: 'doc_a',
      title: 'Rahmenvertrag',
      pageFrom: 4,
      pageTo: 4,
      sectionPath: '2.1 Haftung',
    },
    {
      index: 2,
      chunkId: 'chk_2',
      documentId: 'doc_b',
      title: 'Einkaufsbedingungen',
      pageFrom: 2,
      pageTo: 3,
      sectionPath: '8. Haftung',
    },
  ];

  test('extracts unique positive markers in ascending order', () => {
    expect(extractCitationMarkers('Aussage [2], Details [1][2].')).toEqual([1, 2]);
    expect(extractCitationMarkers('ohne Quellen')).toEqual([]);
  });

  test('accepts answers where every marker maps to a provided chunk', () => {
    const validation = validateCitations('Die Haftung ist begrenzt [1].', chunks);
    expect(validation.valid).toBe(true);
    expect(validation.citations).toHaveLength(1);
    expect(validation.citations[0]).toMatchObject({
      index: 1,
      chunkId: 'chk_1',
      documentId: 'doc_a',
    });
  });

  test('rejects answers with invented or missing citations', () => {
    expect(validateCitations('Antwort ohne Quelle', chunks)).toMatchObject({
      valid: false,
      reason: 'no_citations',
    });
    expect(validateCitations('Antwort [3]', chunks)).toMatchObject({
      valid: false,
      reason: 'invalid_marker',
      invalidMarkers: [3],
    });
    expect(validateCitations('   ', chunks)).toMatchObject({
      valid: false,
      reason: 'empty_answer',
    });
  });
});

describe('pipeline specification validation', () => {
  const validSpec = {
    apiVersion: 'map/v1',
    kind: 'Pipeline',
    metadata: { name: 'smb-contracts-hybrid' },
    spec: {
      source_ref: 'src_smb_contracts',
      index_profile_ref: 'baseline-pg',
      acl_policy: { mode: 'inherit', fail_closed: true },
      nodes: [
        { id: 'parse', type: 'parser', needs: [], config: {} },
        { id: 'chunk', type: 'chunker', needs: ['parse'], config: {} },
        { id: 'embed', type: 'embedder', needs: ['chunk'], config: {} },
        { id: 'index', type: 'index_writer', needs: ['embed'], config: {} },
      ],
    },
  };

  test('accepts a valid pipeline and orders nodes topologically', () => {
    const result = validatePipelineSpec(validSpec);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(orderPipelineNodes(result.value.spec.nodes).map((node) => node.id)).toEqual([
      'parse',
      'chunk',
      'embed',
      'index',
    ]);
  });

  test('rejects cycles, unknown dependencies, duplicate ids and missing index_writer', () => {
    const cyclic = structuredClone(validSpec);
    const firstNode = cyclic.spec.nodes[0];
    if (firstNode === undefined) throw new Error('fixture missing first node');
    firstNode.needs = ['index'];
    expect(validatePipelineSpec(cyclic).ok).toBe(false);

    const unknown = structuredClone(validSpec);
    const secondNode = unknown.spec.nodes[1];
    if (secondNode === undefined) throw new Error('fixture missing second node');
    secondNode.needs = ['missing'];
    expect(validatePipelineSpec(unknown).ok).toBe(false);

    const duplicate = structuredClone(validSpec);
    const duplicateSecondNode = duplicate.spec.nodes[1];
    if (duplicateSecondNode === undefined) throw new Error('fixture missing second node');
    duplicateSecondNode.id = 'parse';
    expect(validatePipelineSpec(duplicate).ok).toBe(false);

    const noIndex = structuredClone(validSpec);
    noIndex.spec.nodes = noIndex.spec.nodes.filter((node) => node.type !== 'index_writer');
    expect(validatePipelineSpec(noIndex).ok).toBe(false);
  });

  test('rejects fail_closed=false and invalid apiVersion', () => {
    const openAcl = structuredClone(validSpec);
    openAcl.spec.acl_policy.fail_closed = false;
    expect(validatePipelineSpec(openAcl).ok).toBe(false);

    expect(validatePipelineSpec({ ...validSpec, apiVersion: 'map/v2' }).ok).toBe(false);
  });
});
