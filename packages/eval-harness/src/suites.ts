import { resolve } from 'node:path';
import type { GateConfig } from './runner';

export type SuiteConfig = {
  readonly id: string;
  readonly datasetPath: string;
  readonly gate: GateConfig;
};

const DATASETS_DIR = resolve(import.meta.dir, '..', 'datasets');

export const SUITES: Record<string, SuiteConfig> = {
  'g0-smoke': {
    id: 'g0-smoke',
    datasetPath: resolve(DATASETS_DIR, 'g0-smoke.jsonl'),
    gate: { minRecallAtK: 0.8, minCitationPresenceRate: 0.9, maxAclLeaks: 0 },
  },
  'g4-acl-smoke': {
    id: 'g4-acl-smoke',
    datasetPath: resolve(DATASETS_DIR, 'g4-acl-smoke.jsonl'),
    gate: { minRecallAtK: 0.8, minCitationPresenceRate: 0.9, maxAclLeaks: 0 },
  },
};
