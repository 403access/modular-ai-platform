export * from './ingestion';

import { err, ok, type Result } from '@map/core';
import {
  orderPipelineNodes,
  type PipelineNode,
  type PipelineSpec,
  type PipelineValidationIssue,
  validatePipelineSpec,
} from '@map/domain';

export type NodeInput = Record<string, unknown>;
export type NodeOutput = Record<string, unknown>;

export type NodeContext = {
  readonly pipelineVersionId: string;
  readonly indexGeneration: string;
  readonly tenantId: string;
  readonly logger: {
    info(message: string, fields?: Record<string, unknown>): void;
    warn(message: string, fields?: Record<string, unknown>): void;
    error(message: string, fields?: Record<string, unknown>): void;
  };
};

export interface PipelineNodeHandler {
  readonly type: string;
  readonly description: string;
  execute(ctx: NodeContext, node: PipelineNode, input: NodeInput): Promise<NodeOutput>;
}

export class PipelineNodeRegistry {
  readonly #handlers = new Map<string, PipelineNodeHandler>();

  register(handler: PipelineNodeHandler): void {
    if (this.#handlers.has(handler.type)) {
      throw new Error(`Pipeline node type already registered: ${handler.type}`);
    }
    this.#handlers.set(handler.type, handler);
  }

  get(type: string): PipelineNodeHandler {
    const handler = this.#handlers.get(type);
    if (handler === undefined) {
      throw new Error(`Unknown pipeline node type: ${type}`);
    }
    return handler;
  }

  has(type: string): boolean {
    return this.#handlers.has(type);
  }

  list(): PipelineNodeHandler[] {
    return [...this.#handlers.values()];
  }
}

export type PipelinePlan = {
  readonly spec: PipelineSpec;
  readonly orderedNodes: readonly PipelineNode[];
};

/**
 * Validiert Spec + Registry-Kompatibilität und liefert die topologisch
 * sortierte Ausführungsreihenfolge. Die eigentliche Ingestion-Ausführung
 * (Parsing/Embedding/Indexierung) folgt in H5.3.
 */
export function compilePipelinePlan(
  input: unknown,
  registry: PipelineNodeRegistry,
): Result<PipelinePlan, PipelineValidationIssue[]> {
  const validated = validatePipelineSpec(input);
  if (!validated.ok) {
    return validated;
  }
  const issues: PipelineValidationIssue[] = [];
  for (const [index, node] of validated.value.spec.nodes.entries()) {
    if (!registry.has(node.type)) {
      issues.push({
        path: `spec.nodes.${index}.type`,
        message: `node type "${node.type}" is not registered`,
      });
    }
  }
  if (issues.length > 0) {
    return err(issues);
  }
  return ok({
    spec: validated.value,
    orderedNodes: orderPipelineNodes(validated.value.spec.nodes),
  });
}
