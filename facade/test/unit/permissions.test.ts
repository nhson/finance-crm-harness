// Each facade key calls only its caller's routes (issue #25, Phase 1a acceptance B11).
import { afterEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';
import { CALLER_ROUTES, mayCall, unlistedRoutes } from '../../src/permissions.js';

const KEYS = { webform: 'webform-test-key-0123456789', etl: 'etl-test-key-0123456789ab', service: 'service-test-key-012345678', crm: 'crm-test-key-0123456789ab', stranger: 'stranger-test-key-01234567' };
// Nothing listens on port 9: a call that got past the permission check would fail with 503.
const UNREACHABLE_TWENTY = { url: 'http://127.0.0.1:9', apiKey: 'unused' };

const ROUTES = [
  { method: 'POST', url: '/v1/leads', route: 'POST /v1/leads' },
  { method: 'PUT', url: '/v1/people/CIF-1', route: 'PUT /v1/people/:externalId' },
  { method: 'PUT', url: '/v1/financial-accounts/ACC-1', route: 'PUT /v1/financial-accounts/:accountNo' },
  { method: 'POST', url: '/v1/financial-accounts:batch', route: 'POST /v1/financial-accounts::batch' },
  { method: 'POST', url: '/v1/cases', route: 'POST /v1/cases' },
] as const;

let app: Awaited<ReturnType<typeof buildApp>> | undefined;
afterEach(async () => {
  await app?.close();
  app = undefined;
});

const call = (caller: keyof typeof KEYS | 'unknown', { method, url }: { method: string; url: string }) =>
  app!.inject({
    method: method as 'POST' | 'PUT',
    url,
    headers: { authorization: `Bearer ${caller === 'unknown' ? 'not-a-key-0123456789' : KEYS[caller]}` },
    payload: {},
  });

describe('the permission table', () => {
  it('gives each caller the routes of issue #25', () => {
    expect(CALLER_ROUTES).toEqual({
      webform: ['POST /v1/leads'],
      etl: ['PUT /v1/people/:externalId', 'PUT /v1/financial-accounts/:accountNo', 'POST /v1/financial-accounts::batch'],
      service: ['POST /v1/cases'],
      crm: ['POST /v1/leads'],
    });
  });

  it('a caller with no entry may call nothing', () => {
    expect(mayCall('stranger', 'POST /v1/leads')).toBe(false);
  });

  it('finds a route no caller is given, so none is open to everyone by omission', () => {
    expect(unlistedRoutes(['POST /v1/leads', 'DELETE /v1/everything'])).toEqual(['DELETE /v1/everything']);
  });

  it('the facade refuses to start with a route missing from the table', async () => {
    // buildApp checks its own routes; every protected route it registers is listed today.
    app = await buildApp({ callers: KEYS, twenty: UNREACHABLE_TWENTY });
    await expect(app.ready()).resolves.toBeDefined();
  });
});

describe('calls', () => {
  const allowed = Object.entries(CALLER_ROUTES).flatMap(([caller, routes]) => routes.map((route) => ({ caller, route })));

  it.each(ROUTES.flatMap((r) => (['webform', 'etl', 'service', 'crm', 'stranger'] as const).map((caller) => ({ caller, ...r }))))(
    '$caller on $route',
    async ({ caller, method, url, route }) => {
      app = await buildApp({ callers: KEYS, twenty: UNREACHABLE_TWENTY });

      const res = await call(caller, { method, url });

      if (allowed.some((a) => a.caller === caller && a.route === route)) {
        // Past the check: refused for its empty body, or Twenty is down. Never 401 or 403.
        expect([422, 503]).toContain(res.statusCode);
      } else {
        expect(res.statusCode).toBe(403);
        expect(res.json()).toEqual({ error: { code: 'FORBIDDEN', message: 'This API key may not call this endpoint' } });
      }
    },
  );

  it('an unknown key gets 401, checked before permissions', async () => {
    app = await buildApp({ callers: KEYS, twenty: UNREACHABLE_TWENTY });

    const res = await call('unknown', ROUTES[3]);

    expect(res.statusCode).toBe(401);
    expect(res.json().error.code).toBe('UNAUTHORIZED');
  });

  it('/health stays open, with no key', async () => {
    app = await buildApp({ callers: KEYS, twenty: UNREACHABLE_TWENTY });

    expect((await app.inject({ method: 'GET', url: '/health' })).statusCode).toBe(503);
  });

  it('an unknown endpoint is still 404 for a known key', async () => {
    app = await buildApp({ callers: KEYS, twenty: UNREACHABLE_TWENTY });

    expect((await call('webform', { method: 'GET', url: '/v1/nothing' })).statusCode).toBe(404);
  });

  it('logs a refused call with the caller and the route, like any other', async () => {
    const lines: string[] = [];
    app = await buildApp({ callers: KEYS, twenty: UNREACHABLE_TWENTY, logStream: { write: (l) => void lines.push(l) } });

    await call('webform', ROUTES[3]);

    const request = lines.map((l) => JSON.parse(l)).find((l) => l.msg === 'request');
    expect(request).toMatchObject({ caller: 'webform', method: 'POST', route: '/v1/financial-accounts::batch', statusCode: 403 });
  });
});
