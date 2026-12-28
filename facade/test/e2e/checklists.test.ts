// Checklists (Phase 1a spec 5.6, acceptance B6), against the running stack. A Sales user moves two
// deals with different products to Application with Move stage; the App's create-checklist function
// gives each its own Checklist, and checklist-complete follows the officer's ticks.
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { inject } from 'vitest';
import { createTestUser, removeTestUsers, signInAsAdmin, type TestUser, twentyGraphql } from './twenty-users.js';

const asAdmin = async (query: string, variables: Record<string, unknown> = {}) => {
  const { data, errors } = await twentyGraphql('graphql', inject('twenty').adminKey, query, variables);
  if (errors?.length) throw new Error(errors[0]!.message);
  return data;
};
const asOfficer = async (query: string, variables: Record<string, unknown> = {}) => {
  const { data, errors } = await twentyGraphql('graphql', officer.token, query, variables);
  if (errors?.length) throw new Error(errors[0]!.message);
  return data;
};
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function waitFor<T>(what: string, check: () => Promise<T | undefined>, timeoutMs = 30_000): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = await check();
    if (value !== undefined) return value;
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${what}`);
    await sleep(500);
  }
}

const run = randomUUID().slice(0, 8);
// Templates made here name products of their own, so they reach only this file's deals; afterAll
// deletes them.
const TEMPLATE_PREFIX = `Checklist e2e ${run}`;
const LOAN_PRODUCT = `Home loan ${run}`;
const CARD_PRODUCT = `Gold card ${run}`;
let adminToken: string;
let officer: TestUser;

type Template = { document: string; productType: string; productName: string | null; required: boolean; sequence: number };
type Item = { id: string; document: string; required: boolean; received: boolean; sequence: number };

const templates = async (): Promise<Template[]> =>
  (await asAdmin('{ checklistTemplates(first: 500) { edges { node { document productType productName required sequence } } } }')).checklistTemplates.edges.map((e: any) => e.node);

/** What the spec says a deal gets: its type's rows that name no product, and the rows naming its product. */
const expectedDocuments = (all: Template[], productType: string, productName: string) =>
  [...new Set(all.filter((t) => t.productType === productType && (!t.productName || t.productName === productName)).map((t) => t.document.trim()))].sort();

const newDeal = async (productType: string, productName: string) =>
  (
    await asAdmin('mutation($data:OpportunityCreateInput!){ createOpportunity(data:$data){ id } }', {
      data: { name: `Checklist ${run}`, stage: 'QUALIFIED', productType, productName, amount: { amountMicros: 30_000_000_000_000, currencyCode: 'VND' }, ownerId: officer.memberId },
    })
  ).createOpportunity.id as string;

/** The officer moves the deal with Move stage, as the button does. */
async function moveStage(opportunityId: string, stage: string) {
  const { url } = inject('twenty');
  const res = await fetch(`${url}/s/move-stage`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: url, authorization: `Bearer ${officer.token}` },
    body: JSON.stringify({ opportunityId, stage }),
  });
  expect(res.status).toBe(200);
}
const moveToApplication = (opportunityId: string) => moveStage(opportunityId, 'APPLICATION');

const items = async (opportunityId: string): Promise<Item[]> =>
  (await asOfficer('query($id:UUID!){ checklistItems(filter:{ opportunityId: { eq: $id } }, first: 200){ edges { node { id document required received sequence } } } }', { id: opportunityId }))
    .checklistItems.edges.map((e: any) => e.node);

const complete = async (id: string): Promise<boolean> =>
  (await asAdmin('query($id:UUID!){ opportunities(filter:{ id: { eq: $id } }){ edges { node { checklistComplete } } } }', { id })).opportunities.edges[0].node.checklistComplete;

const waitForComplete = (id: string, value: boolean) => waitFor(`checklistComplete to be ${value}`, async () => ((await complete(id)) === value ? true : undefined));

const tick = (id: string, received: boolean) => asOfficer('mutation($id:UUID!, $received:Boolean){ updateChecklistItem(id:$id, data:{ received: $received }){ id } }', { id, received });

beforeAll(async () => {
  adminToken = await signInAsAdmin();
  officer = await createTestUser(adminToken, 'Sales');
  const rows = [
    { document: `${TEMPLATE_PREFIX}: property valuation`, productType: 'LOAN', productName: LOAN_PRODUCT, required: true, sequence: 10 },
    { document: `${TEMPLATE_PREFIX}: salary statement`, productType: 'CARD', productName: CARD_PRODUCT, required: false, sequence: 10 },
    // Required rows of the test's own, so the ticks below never depend on the placeholder templates.
    { document: `${TEMPLATE_PREFIX}: card application`, productType: 'CARD', productName: CARD_PRODUCT, required: true, sequence: 11 },
    { document: `${TEMPLATE_PREFIX}: card ID copy`, productType: 'CARD', productName: CARD_PRODUCT, required: true, sequence: 12 },
  ];
  for (const data of rows) await asAdmin('mutation($data:ChecklistTemplateCreateInput!){ createChecklistTemplate(data:$data){ id } }', { data });
}, 120_000);

afterAll(async () => {
  for (const deleted of [false, true]) {
    await asAdmin(`mutation { destroyChecklistTemplates(filter: { document: { like: "${TEMPLATE_PREFIX}%" }${deleted ? ', deletedAt: { is: NOT_NULL }' : ''} }) { id } }`);
  }
  if (adminToken) await removeTestUsers(adminToken);
});

describe('Checklists (spec 5.6, B6)', () => {
  let loanDeal: string;
  let cardDeal: string;

  it('two products get two different Checklists at Application', async () => {
    loanDeal = await newDeal('LOAN', LOAN_PRODUCT);
    cardDeal = await newDeal('CARD', CARD_PRODUCT);
    const all = await templates();

    for (const id of [loanDeal, cardDeal]) await moveToApplication(id);
    const checklist = (id: string) =>
      waitFor(`the Checklist of ${id}`, async () => {
        const found = await items(id);
        return found.length ? found : undefined;
      });
    const loanItems = await checklist(loanDeal);
    const cardItems = await checklist(cardDeal);

    expect(loanItems.map((i) => i.document).sort()).toEqual(expectedDocuments(all, 'LOAN', LOAN_PRODUCT));
    expect(cardItems.map((i) => i.document).sort()).toEqual(expectedDocuments(all, 'CARD', CARD_PRODUCT));
    expect(loanItems.map((i) => i.document)).toContain(`${TEMPLATE_PREFIX}: property valuation`);
    expect(cardItems.map((i) => i.document)).not.toContain(`${TEMPLATE_PREFIX}: property valuation`);
    expect(cardItems.find((i) => i.document === `${TEMPLATE_PREFIX}: salary statement`)).toMatchObject({ required: false, received: false });
    expect(await complete(loanDeal)).toBe(false);
  }, 90_000);

  it('ticking the last required item marks the Checklist complete; unticking one clears it', async () => {
    const required = (await items(cardDeal)).filter((i) => i.required);
    expect(required.length).toBeGreaterThanOrEqual(2);

    for (const item of required.slice(0, -1)) await tick(item.id, true);
    await sleep(3_000);
    expect(await complete(cardDeal)).toBe(false);

    // The optional salary statement stays unticked: it does not hold the Checklist back.
    await tick(required.at(-1)!.id, true);
    await waitForComplete(cardDeal, true);

    await tick(required[0]!.id, false);
    await waitForComplete(cardDeal, false);

    // Removing the one missing document leaves nothing missing.
    await asAdmin('mutation($id:UUID!){ deleteChecklistItem(id:$id){ id } }', { id: required[0]!.id });
    await waitForComplete(cardDeal, true);
  }, 90_000);

  it('an officer cannot set checklistComplete by hand', async () => {
    const answer = await twentyGraphql('graphql', officer.token, 'mutation($id:UUID!){ updateOpportunity(id:$id, data:{ checklistComplete: true }){ id } }', { id: loanDeal });
    expect(answer.errors?.[0]?.message).toMatch(/permission/i);
    expect(await complete(loanDeal)).toBe(false);
  });

  it('a deal that comes back to Application keeps its Checklist and its ticks', async () => {
    const [first] = await items(loanDeal);
    await tick(first!.id, true);
    const before = (await items(loanDeal)).length;

    await moveStage(loanDeal, 'QUALIFIED');
    await moveToApplication(loanDeal);
    await sleep(5_000);

    const after = await items(loanDeal);
    expect(after.length).toBe(before);
    expect(after.find((i) => i.id === first!.id)?.received).toBe(true);
  }, 60_000);
});
