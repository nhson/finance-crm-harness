// The App's one client of the API facade (ADR 0016), as caller `crm`. The facade decides who a
// Person is; nothing in the App matches People.

// The facade's service name on the stack's private network, locally and on the VPS.
const FACADE_URL = 'http://facade:8080';
const TIMEOUT_MS = 20_000;

export type FacadeLead = {
  fullName: string;
  phone: string;
  productType: string;
  source: string;
  amount?: number;
  note?: string;
  personId?: string;
  ownerId?: string;
  referredById?: string;
  referralReason?: string;
  nationalId?: string;
  email?: string;
  /** From a Lead import: the Lead is created in the Import pool. */
  inImportPool?: true;
};

export type FacadeAnswer =
  | { ok: true; match: 'new' | 'existing' | 'ambiguous'; opportunityId: string; personId: string }
  | { ok: true; match: 'matched'; opportunityId: string; personId: string; ownerId: string | null }
  | { ok: false; code: string; field?: string };

export async function postLead(lead: FacadeLead, idempotencyKey: string): Promise<FacadeAnswer> {
  const key = process.env.FACADE_API_KEY;
  if (!key) {
    console.error('The App has no facade key: run `make apply` (docs/runbook.md)');
    return { ok: false, code: 'UPSTREAM_UNAVAILABLE' };
  }
  try {
    const res = await fetch(`${FACADE_URL}/v1/leads`, {
      method: 'POST',
      headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json', 'idempotency-key': idempotencyKey },
      body: JSON.stringify(lead),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const body: any = await res.json();
    if (res.ok) return { ok: true, ...body };
    // The code only: a message could quote what was sent.
    console.error(`The facade refused a Lead: HTTP ${res.status} ${body?.error?.code} ${body?.error?.field ?? ''}`);
    return { ok: false, code: body?.error?.code ?? 'INTERNAL_ERROR', field: body?.error?.field };
  } catch (error) {
    console.error(`The facade did not answer: ${(error as Error).name}`);
    return { ok: false, code: 'UPSTREAM_UNAVAILABLE' };
  }
}
