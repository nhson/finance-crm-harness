// The facade skeleton against the live stack (issue #3).
import { describe, expect, it } from 'vitest';
import { call } from './facade.js';

describe('GET /health', () => {
  it('answers 200 when Twenty is up and the facade holds a working key', async () => {
    const res = await call('none', 'GET', '/health');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });
});

describe('authentication', () => {
  it('refuses a request without a key with 401 UNAUTHORIZED', async () => {
    const res = await call('none', 'POST', '/v1/leads', { body: {} });

    expect(res.status).toBe(401);
    expect(res.body).toEqual({ error: { code: 'UNAUTHORIZED', message: expect.any(String) } });
  });

  it('refuses an unknown key with 401 UNAUTHORIZED', async () => {
    const res = await call({ key: 'not-a-real-key-0000000000' }, 'POST', '/v1/leads', { body: {} });

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('accepts each configured caller', async () => {
    for (const caller of ['webform', 'etl'] as const) {
      const res = await call(caller, 'GET', '/v1/nothing-here');

      expect(res.status).toBe(404);
      expect(res.body).toEqual({ error: { code: 'NOT_FOUND', message: expect.any(String) } });
    }
  });
});

describe('correlation ID', () => {
  it('echoes the caller X-Request-Id', async () => {
    const res = await call('webform', 'GET', '/v1/nothing-here', { headers: { 'x-request-id': 'e2e-corr-42' } });

    expect(res.headers.get('x-request-id')).toBe('e2e-corr-42');
  });
});
