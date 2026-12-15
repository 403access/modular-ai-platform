import { describe, expect, test } from 'bun:test';
import { compilePipelinePlan, type PipelineNodeHandler, PipelineNodeRegistry } from '../src';

const handler = (type: string): PipelineNodeHandler => ({
  type,
  description: `test handler ${type}`,
  async execute() {
    return {};
  },
});

const spec = {
  apiVersion: 'map/v1',
  kind: 'Pipeline',
  metadata: { name: 'smoke-pipeline' },
  spec: {
    source_ref: 'src_test',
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

describe('pipeline plan compilation', () => {
  test('orders nodes and validates against registered node handlers', () => {
    const registry = new PipelineNodeRegistry();
    for (const type of ['parser', 'chunker', 'embedder', 'index_writer']) {
      registry.register(handler(type));
    }
    expect(registry.list()).toHaveLength(4);
    expect(() => registry.register(handler('parser'))).toThrow('already registered');

    const plan = compilePipelinePlan(spec, registry);
    expect(plan.ok).toBe(true);
    if (plan.ok) {
      expect(plan.value.orderedNodes.map((node) => node.id)).toEqual([
        'parse',
        'chunk',
        'embed',
        'index',
      ]);
    }
  });

  test('reports unknown node types before execution', () => {
    const registry = new PipelineNodeRegistry();
    registry.register(handler('parser'));
    const plan = compilePipelinePlan(spec, registry);
    expect(plan.ok).toBe(false);
    if (!plan.ok) {
      expect(plan.error.map((issue) => issue.message).join(' ')).toContain('not registered');
    }
  });
});
