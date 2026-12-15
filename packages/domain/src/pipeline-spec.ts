import { err, ok, type Result } from '@map/core';
import { z } from 'zod';

export const PipelineNodeSchema = z.object({
  id: z.string().min(1).max(64),
  type: z.string().min(1).max(64),
  needs: z.array(z.string().min(1)).default([]),
  config: z.record(z.string(), z.unknown()).default({}),
});

export const PipelineSpecSchema = z.object({
  apiVersion: z.literal('map/v1'),
  kind: z.literal('Pipeline'),
  metadata: z.object({
    name: z
      .string()
      .min(1)
      .max(80)
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'must be kebab-case'),
    description: z.string().max(500).optional(),
  }),
  spec: z.object({
    source_ref: z.string().min(1),
    index_profile_ref: z.string().min(1),
    acl_policy: z.object({
      mode: z.enum(['inherit', 'public', 'manual']),
      fail_closed: z.literal(true),
    }),
    nodes: z.array(PipelineNodeSchema).min(1).max(64),
    retry_policy: z
      .object({
        max_attempts: z.number().int().min(1).max(10).default(3),
        backoff: z.enum(['fixed', 'exponential']).default('exponential'),
      })
      .optional(),
    resource_profile: z.string().min(1).max(64).optional(),
  }),
});

export type PipelineNode = z.infer<typeof PipelineNodeSchema>;
export type PipelineSpec = z.infer<typeof PipelineSpecSchema>;

export type PipelineValidationIssue = {
  readonly path: string;
  readonly message: string;
};

function findCycle(nodes: readonly PipelineNode[]): string[] | null {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const state = new Map<string, 'visiting' | 'visited'>();
  const stack: string[] = [];

  const visit = (id: string): string[] | null => {
    const current = state.get(id);
    if (current === 'visiting') {
      return [...stack.slice(stack.indexOf(id)), id];
    }
    if (current === 'visited') {
      return null;
    }
    const node = byId.get(id);
    if (node === undefined) {
      return null;
    }
    state.set(id, 'visiting');
    stack.push(id);
    for (const dependency of node.needs) {
      const cycle = visit(dependency);
      if (cycle !== null) {
        return cycle;
      }
    }
    stack.pop();
    state.set(id, 'visited');
    return null;
  };

  for (const node of nodes) {
    const cycle = visit(node.id);
    if (cycle !== null) {
      return cycle;
    }
  }
  return null;
}

/**
 * Validiert eine Pipeline-Spezifikation (Schema + Semantik):
 * eindeutige Knoten-IDs, existierende `needs`-Referenzen, azyklischer Graph,
 * mindestens ein `index_writer` und `acl_policy.fail_closed = true`.
 */
export function validatePipelineSpec(
  input: unknown,
): Result<PipelineSpec, PipelineValidationIssue[]> {
  const parsed = PipelineSpecSchema.safeParse(input);
  if (!parsed.success) {
    return err(
      parsed.error.issues.map((issue) => ({
        path: issue.path.join('.') || '(root)',
        message: issue.message,
      })),
    );
  }

  const spec = parsed.data;
  const issues: PipelineValidationIssue[] = [];
  const seen = new Set<string>();
  const nodes = spec.spec.nodes;

  for (const [index, node] of nodes.entries()) {
    if (seen.has(node.id)) {
      issues.push({ path: `spec.nodes.${index}.id`, message: `duplicate node id "${node.id}"` });
    }
    seen.add(node.id);
  }

  for (const [index, node] of nodes.entries()) {
    for (const [needIndex, dependency] of node.needs.entries()) {
      if (!seen.has(dependency)) {
        issues.push({
          path: `spec.nodes.${index}.needs.${needIndex}`,
          message: `unknown dependency "${dependency}"`,
        });
      }
    }
    if (node.needs.includes(node.id)) {
      issues.push({
        path: `spec.nodes.${index}.needs`,
        message: `node "${node.id}" must not depend on itself`,
      });
    }
  }

  if (issues.length === 0) {
    const cycle = findCycle(nodes);
    if (cycle !== null) {
      issues.push({ path: 'spec.nodes', message: `dependency cycle: ${cycle.join(' -> ')}` });
    }
  }

  if (!nodes.some((node) => node.type === 'index_writer')) {
    issues.push({
      path: 'spec.nodes',
      message: 'pipeline requires at least one index_writer node',
    });
  }

  return issues.length === 0 ? ok(spec) : err(issues);
}

/** Topologische Sortierung der Knoten (Abhängigkeiten zuerst). */
export function orderPipelineNodes(nodes: readonly PipelineNode[]): PipelineNode[] {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const ordered: PipelineNode[] = [];
  const state = new Map<string, 'visiting' | 'visited'>();

  const visit = (id: string): void => {
    if (state.get(id) === 'visited') return;
    if (state.get(id) === 'visiting') {
      throw new Error(`Pipeline dependency cycle at node "${id}"`);
    }
    const node = byId.get(id);
    if (node === undefined) {
      throw new Error(`Unknown pipeline dependency "${id}"`);
    }
    state.set(id, 'visiting');
    for (const dependency of node.needs) {
      visit(dependency);
    }
    state.set(id, 'visited');
    ordered.push(node);
  };

  for (const node of nodes) {
    visit(node.id);
  }
  return ordered;
}
