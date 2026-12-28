// In-process tests of the facade's HTTP API (the agreed seam), for behaviour the live-stack e2e
// suite can't reach cheaply: Twenty being down, and what ends up in the log.
import { afterEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';

const WEBFORM_KEY = 'webform-test-key-0123456789';

// Nothing listens on port 9 (discard), so Twenty is "down".
const UNREACHABLE_TWENTY = { url: 'http://127.0.0.1:9', apiKey: 'unused' };

let app: Awaited<ReturnType<typeof buildApp>> | undefined;
afterEach(async () => {
  await app?.close();
  app = undefined;
});

describe('GET /health', () => {
  it('needs no key and answers 503 UPSTREAM_UNAVAILABLE when Twenty cannot be reached', async () => {
    app = await buildApp({ callers: { webform: WEBFORM_KEY }, twenty: UNREACHABLE_TWENTY });

    const res = await app.inject({ method: 'GET', url: '/health' });

    expect(res.statusCode).toBe(503);
    expect(res.json()).toEqual({
      error: { code: 'UPSTREAM_UNAVAILABLE', message: expect.any(String) },
    });
  });
});

describe('request log', () => {
  const capture = () => {
    const lines: string[] = [];
    return { lines, stream: { write: (line: string) => void lines.push(line) } };
  };

  it('writes one JSON line per request with the correlation ID and caller, and no personal data', async () => {
    const log = capture();
    app = await buildApp({
      callers: { webform: WEBFORM_KEY },
      twenty: UNREACHABLE_TWENTY,
      logStream: log.stream,
    });

    const res = await app.inject({
      method: 'PUT',
      url: '/v1/financial-accounts/ACC-0012345',
      headers: { authorization: `Bearer ${WEBFORM_KEY}`, 'x-request-id': 'req-abc-123' },
      payload: { phone: '0912345678', nationalId: '001099012345', holderExternalId: 'CIF-777' },
    });

    expect(res.headers['x-request-id']).toBe('req-abc-123');
    const requestLines = log.lines.map((l) => JSON.parse(l)).filter((l) => l.reqId === 'req-abc-123');
    expect(requestLines).toHaveLength(1);
    expect(requestLines[0]).toMatchObject({ reqId: 'req-abc-123', caller: 'webform', method: 'PUT', statusCode: res.statusCode });
    const everything = log.lines.join('\n');
    for (const secret of ['ACC-0012345', '0912345678', '001099012345', 'CIF-777', WEBFORM_KEY]) {
      expect(everything).not.toContain(secret);
    }
  });

  it('generates a correlation ID when the caller sends none', async () => {
    const log = capture();
    app = await buildApp({ callers: { webform: WEBFORM_KEY }, twenty: UNREACHABLE_TWENTY, logStream: log.stream });

    const res = await app.inject({ method: 'GET', url: '/health' });

    const id = res.headers['x-request-id'];
    expect(id).toEqual(expect.stringMatching(/^[0-9a-f-]{36}$/));
    expect(log.lines.map((l) => JSON.parse(l)).filter((l) => l.reqId === id)).toHaveLength(1);
  });

  it('logs an unexpected error with the caller and stack frames, never its message', async () => {
    const log = capture();
    app = await buildApp({ callers: { webform: WEBFORM_KEY }, twenty: UNREACHABLE_TWENTY, logStream: log.stream });
    // Stands in for route code that fails with request data in the message, after the key and its
    // permission were checked.
    app.addHook('preHandler', async () => {
      throw new Error('cannot save phone 0912345678');
    });

    const res = await app.inject({ method: 'POST', url: '/v1/leads', headers: { authorization: `Bearer ${WEBFORM_KEY}` }, payload: {} });

    expect(res.statusCode).toBe(500);
    expect(res.json()).toEqual({ error: { code: 'INTERNAL_ERROR', message: expect.any(String) } });
    const errorLine = log.lines.map((l) => JSON.parse(l)).find((l) => l.msg === 'unhandled error');
    expect(errorLine).toMatchObject({ caller: 'webform', err: { type: 'Error', frames: expect.stringContaining('at ') } });
    expect(log.lines.join('\n')).not.toContain('0912345678');
  });
});

describe('authentication', () => {
  it('refuses a request without a key with 401 UNAUTHORIZED in the error shape', async () => {
    app = await buildApp({ callers: { webform: WEBFORM_KEY }, twenty: UNREACHABLE_TWENTY });

    const res = await app.inject({ method: 'POST', url: '/v1/leads', payload: {} });

    expect(res.statusCode).toBe(401);
    expect(res.json()).toEqual({
      error: { code: 'UNAUTHORIZED', message: expect.any(String) },
    });
  });

  it('refuses an unknown key with 401 UNAUTHORIZED', async () => {
    app = await buildApp({ callers: { webform: WEBFORM_KEY }, twenty: UNREACHABLE_TWENTY });

    const res = await app.inject({
      method: 'POST',
      url: '/v1/leads',
      headers: { authorization: 'Bearer not-a-real-key' },
      payload: {},
    });

    expect(res.statusCode).toBe(401);
    expect(res.json().error.code).toBe('UNAUTHORIZED');
  });

  it('answers a known key on an unknown path with 404 NOT_FOUND in the error shape', async () => {
    app = await buildApp({ callers: { webform: WEBFORM_KEY }, twenty: UNREACHABLE_TWENTY });

    const res = await app.inject({
      method: 'GET',
      url: '/v1/nothing-here',
      headers: { authorization: `Bearer ${WEBFORM_KEY}` },
    });

    expect(res.statusCode).toBe(404);
    expect(res.json()).toEqual({ error: { code: 'NOT_FOUND', message: expect.any(String) } });
  });
});

describe('unreadable requests', () => {
  it.each([
    ['malformed JSON', 'application/json', '{"fullName": '],
    ['a body that is not JSON', 'text/plain', 'fullName=An'],
  ])('answers %s with 422 VALIDATION_FAILED, not 500', async (_case, contentType, payload) => {
    app = await buildApp({ callers: { webform: WEBFORM_KEY }, twenty: UNREACHABLE_TWENTY });

    const res = await app.inject({
      method: 'POST',
      url: '/v1/leads',
      headers: { authorization: `Bearer ${WEBFORM_KEY}`, 'content-type': contentType, 'idempotency-key': 'key-12345678' },
      payload,
    });

    expect(res.statusCode).toBe(422);
    expect(res.json()).toEqual({ error: { code: 'VALIDATION_FAILED', message: expect.any(String) } });
  });
});
