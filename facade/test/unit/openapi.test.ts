// The OpenAPI file is the contract outside teams build against (F0-41).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { CALLER_ROUTES } from '../../src/permissions.js';

const contract = parse(readFileSync(join(import.meta.dirname, '..', '..', 'openapi.yaml'), 'utf8'));

function collectRefs(node: unknown, refs: string[] = []): string[] {
  if (Array.isArray(node)) node.forEach((n) => collectRefs(n, refs));
  else if (node && typeof node === 'object') {
    for (const [key, value] of Object.entries(node)) {
      if (key === '$ref' && typeof value === 'string') refs.push(value);
      else collectRefs(value, refs);
    }
  }
  return refs;
}

const resolve = (ref: string) =>
  ref
    .replace(/^#\//, '')
    .split('/')
    .reduce<unknown>((node, part) => (node as Record<string, unknown> | undefined)?.[part], contract);

describe('OpenAPI contract', () => {
  it('describes the five endpoints of the spec and the health check', () => {
    expect(Object.keys(contract.paths).sort()).toEqual([
      '/health',
      '/v1/cases',
      '/v1/financial-accounts/{accountNo}',
      '/v1/financial-accounts:batch',
      '/v1/leads',
      '/v1/people/{externalId}',
    ]);
  });

  it('has no dangling $ref', () => {
    const dangling = collectRefs(contract).filter((ref) => resolve(ref) === undefined);
    expect(dangling).toEqual([]);
  });

  it('lists exactly the error codes the facade can return', () => {
    expect(contract.components.schemas.Error.properties.error.properties.code.enum.sort()).toEqual(
      [
        'FORBIDDEN',
        'IDEMPOTENCY_CONFLICT',
        'INTERNAL_ERROR',
        'NOT_FOUND',
        'PERSON_NOT_RESOLVED',
        'UNAUTHORIZED',
        'UPSTREAM_UNAVAILABLE',
        'VALIDATION_FAILED',
      ],
    );
  });

  it('names, on each endpoint, the callers the facade lets call it (x-callers)', () => {
    // OpenAPI paths use {param} and a plain ':'; Fastify routes use :param and '::'.
    const asRoute = (path: string) => path.replace(/\{(\w+)\}/g, ':$1').replace(/:batch$/, '::batch');
    const documented: Record<string, string[]> = {};
    for (const [path, operations] of Object.entries<Record<string, { 'x-callers'?: string[] }>>(contract.paths)) {
      for (const [method, operation] of Object.entries(operations)) {
        for (const caller of operation['x-callers'] ?? []) (documented[caller] ??= []).push(`${method.toUpperCase()} ${asRoute(path)}`);
      }
    }
    const sorted = (table: Record<string, readonly string[]>) => Object.fromEntries(Object.entries(table).map(([k, v]) => [k, [...v].sort()]));
    expect(sorted(documented)).toEqual(sorted(CALLER_ROUTES));
  });
});
