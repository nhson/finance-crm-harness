// Each facade key calls only its caller's routes (issue #25, Phase 1a acceptance B11), against the
// running stack: a refused call answers 403 FORBIDDEN and writes nothing to Twenty. A key whose
// caller has no entry at all is covered by the unit tests (test/unit/permissions.test.ts), since
// the running facade has only the configured keys.
import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { inject } from 'vitest';

const facade = (method: string, path: string, caller: string, body: unknown, headers: Record<string, string> = {}) =>
  fetch(`${inject('facadeUrl')}${path}`, {
    method,
    headers: { 'content-type': 'application/json', authorization: `Bearer ${inject('callerKeys')[caller]}`, ...headers },
    body: JSON.stringify(body),
  });

const twentyCount = async (plural: string, field: string, value: string) => {
  const res = await fetch(`${inject('twenty').url}/graphql`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${inject('twenty').adminKey}` },
    body: JSON.stringify({ query: `query($v:String){ ${plural}(filter:{ ${field}: { eq: $v } }){ totalCount } }`, variables: { v: value } }),
  });
  return ((await res.json()) as any).data[plural].totalCount as number;
};

const phone = () => `09${String(Math.floor(Math.random() * 1e8)).padStart(8, '0')}`;

describe('facade keys limited to their routes (#25, B11)', () => {
  it('refuses the web-form key on each ETL route, writing nothing', async () => {
    const externalId = `SCOPE-${randomUUID().slice(0, 8)}`;
    const accountNo = `SCOPE-${randomUUID().slice(0, 8)}`;
    const account = { holderExternalId: externalId, productType: 'LOAN', productName: 'Vay', status: 'ACTIVE', outstandingBalance: 1 };

    for (const [method, path, body] of [
      ['PUT', `/v1/people/${externalId}`, { fullName: 'Scope Check', phone: phone() }],
      ['PUT', `/v1/financial-accounts/${accountNo}`, account],
      ['POST', '/v1/financial-accounts:batch', { items: [{ accountNo, ...account }] }],
    ] as const) {
      const res = await facade(method, path, 'webform', body);

      expect(res.status, `${method} ${path}`).toBe(403);
      expect(await res.json()).toEqual({ error: { code: 'FORBIDDEN', message: 'This API key may not call this endpoint' } });
    }
    expect(await twentyCount('people', 'externalId', externalId)).toBe(0);
    expect(await twentyCount('financialAccounts', 'accountNo', accountNo)).toBe(0);
  });

  it('refuses the ETL key and the service key on POST /v1/leads, writing nothing', async () => {
    for (const caller of ['etl', 'service']) {
      const key = randomUUID();
      const res = await facade('POST', '/v1/leads', caller, { fullName: 'Scope Check', phone: phone(), productType: 'LOAN', source: 'WEB_FORM' }, { 'idempotency-key': key });

      expect(res.status, caller).toBe(403);
      expect(await twentyCount('opportunities', 'requestId', key)).toBe(0);
    }
  });

  it('refuses the web-form key on POST /v1/cases', async () => {
    const res = await facade('POST', '/v1/cases', 'webform', { subject: 'Scope check', caseType: 'ENQUIRY', person: { phone: phone() } }, { 'idempotency-key': randomUUID() });

    expect(res.status).toBe(403);
  });

  it('still lets each caller reach its own routes', async () => {
    // An empty body is refused for its content (422), which is past the permission check.
    for (const [caller, method, path] of [
      ['webform', 'POST', '/v1/leads'],
      ['etl', 'PUT', '/v1/people/SCOPE-OWN'],
      ['etl', 'PUT', '/v1/financial-accounts/SCOPE-OWN'],
      ['etl', 'POST', '/v1/financial-accounts:batch'],
      ['service', 'POST', '/v1/cases'],
    ] as const) {
      const res = await facade(method, path, caller, {}, { 'idempotency-key': randomUUID() });
      expect(res.status, `${caller} ${method} ${path}`).toBe(422);
    }
  });
});
