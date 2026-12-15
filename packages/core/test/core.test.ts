import { describe, expect, test } from 'bun:test';
import {
  AppError,
  appVersion,
  createLogger,
  envBoolean,
  envPort,
  envString,
  err,
  isOk,
  mapResult,
  newId,
  newTraceId,
  notFound,
  ok,
  redact,
  signServiceToken,
  unwrapOr,
  verifyServiceToken,
} from '../src';

describe('result helpers', () => {
  test('ok/err are discriminated and map only ok values', () => {
    const success = ok(2);
    expect(isOk(success)).toBe(true);
    expect(mapResult(success, (value) => value * 3)).toEqual(ok(6));

    const failure = err('boom');
    expect(isOk(failure)).toBe(false);
    expect(mapResult(failure, (value: number) => value * 3)).toEqual(err('boom'));
    expect(unwrapOr(failure, 9)).toBe(9);
  });
});

describe('ids', () => {
  test('newId creates prefixed unique ids', () => {
    const first = newId('doc');
    const second = newId('doc');
    expect(first).toMatch(/^doc_[0-9a-f]{32}$/);
    expect(first).not.toBe(second);
    expect(() => newId('Bad-Prefix')).toThrow();
  });

  test('newTraceId creates 32 hex characters', () => {
    expect(newTraceId()).toMatch(/^[0-9a-f]{32}$/);
  });
});

describe('errors', () => {
  test('toProblem keeps RFC 9457 fields and trace id', () => {
    const problem = notFound('document not found').toProblem('abc123', '/api/v1/documents/1');
    expect(problem).toMatchObject({
      type: 'https://errors.modular-ai-platform.eu/not_found',
      title: 'Not Found',
      status: 404,
      detail: 'document not found',
      instance: '/api/v1/documents/1',
      trace_id: 'abc123',
    });
  });

  test('AppError carries optional field errors without exposing stack', () => {
    const error = new AppError({
      status: 400,
      code: 'validation_error',
      title: 'Validation Error',
      detail: 'invalid query',
      errors: [{ field: 'query', message: 'required' }],
    });
    expect(error.toProblem('t').errors).toEqual([{ field: 'query', message: 'required' }]);
    expect(JSON.stringify(error.toProblem('t'))).not.toContain('stack');
  });
});

describe('config helpers', () => {
  test('read strings, ports, booleans and version with fallbacks', () => {
    const env = { PORT: '8080', FLAG: 'yes', EMPTY: '  ' };
    expect(envString('EMPTY', 'fallback', env)).toBe('fallback');
    expect(envPort('PORT', 3000, env)).toBe(8080);
    expect(envPort('MISSING', 3000, env)).toBe(3000);
    expect(() => envPort('BAD', 3000, { BAD: '70000' })).toThrow();
    expect(envBoolean('FLAG', false, env)).toBe(true);
    expect(envBoolean('MISSING', false, env)).toBe(false);
    expect(() => envBoolean('BAD', false, { BAD: 'maybe' })).toThrow();
    expect(appVersion({})).toBe('0.1.0');
  });
});

describe('logger redaction', () => {
  test('redacts secrets recursively and keeps metadata', () => {
    expect(
      redact({
        authorization: 'Bearer abc',
        nested: { password: 'secret', apiKey: 'k', documentId: 'doc_1' },
        list: [{ token: 't', ok: true }],
      }),
    ).toEqual({
      authorization: '[redacted]',
      nested: { password: '[redacted]', apiKey: '[redacted]', documentId: 'doc_1' },
      list: [{ token: '[redacted]', ok: true }],
    });
  });

  test('createLogger returns chainable child logger', () => {
    const logger = createLogger('test', { component: 'unit' }).child({ tenant: 't1' });
    expect(typeof logger.info).toBe('function');
  });
});

describe('service tokens', () => {
  test('signs and verifies claims with tenant binding, groups and roles', () => {
    const token = signServiceToken(
      {
        sub: 'user:alice',
        tenantId: 'tenant-1',
        groups: ['group:legal'],
        roles: ['query:read'],
        now: new Date('2026-12-15T10:00:00Z'),
        expiresInSeconds: 60,
      },
      'test-secret',
    );
    const verified = verifyServiceToken(token, 'test-secret', {
      now: new Date('2026-12-15T10:00:30Z'),
    });
    expect(verified.ok).toBe(true);
    if (verified.ok) {
      expect(verified.claims).toMatchObject({
        sub: 'user:alice',
        tid: 'tenant-1',
        groups: ['group:legal'],
        roles: ['query:read'],
      });
    }
  });

  test('rejects tampered, expired, malformed and wrong-secret tokens', () => {
    const token = signServiceToken(
      { sub: 'user:alice', tenantId: 'tenant-1', expiresInSeconds: 60, now: new Date(1000) },
      'test-secret',
    );
    expect(verifyServiceToken(token, 'other-secret').ok).toBe(false);
    expect(verifyServiceToken(`${token}x`, 'test-secret').ok).toBe(false);
    expect(verifyServiceToken('not-a-jwt', 'test-secret').ok).toBe(false);
    expect(verifyServiceToken(token, 'test-secret', { now: new Date(120_000) }).ok).toBe(false);
    expect(verifyServiceToken('', 'test-secret').ok).toBe(false);
  });
});
