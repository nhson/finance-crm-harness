// Checklists (Phase 1a spec 5.6, acceptance B6): which template rows a deal gets at Application,
// and when its Checklist is complete.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checklistFor, isChecklistComplete, type TemplateRow } from '../src/logic/checklist.ts';

const row = (document: string, over: Partial<TemplateRow> = {}): TemplateRow => ({
  document,
  productType: 'LOAN',
  productName: null,
  required: true,
  sequence: 0,
  ...over,
});

const TEMPLATES: TemplateRow[] = [
  row('National ID', { sequence: 0 }),
  row('Proof of income', { sequence: 1 }),
  row('Proof of address', { sequence: 2 }),
  row('Signed application', { sequence: 3 }),
  row('Car registration', { productName: 'Car loan', sequence: 4 }),
  row('National ID', { productType: 'CARD', sequence: 0 }),
  row('Signed application', { productType: 'CARD', sequence: 1 }),
  row('Salary statement', { productType: 'CARD', productName: 'Platinum', required: false, sequence: 2 }),
];
const documents = (deal: { productType: string | null; productName: string | null }) => checklistFor(deal, TEMPLATES).map((i) => i.document);

test("a deal gets every row for its product type that names no product, in the template's order", () => {
  assert.deepEqual(documents({ productType: 'LOAN', productName: 'Personal loan' }), ['National ID', 'Proof of income', 'Proof of address', 'Signed application']);
  assert.deepEqual(documents({ productType: 'CARD', productName: null }), ['National ID', 'Signed application']);
});

test('a row that names a product applies only to that product, matched without regard to case or spaces', () => {
  assert.deepEqual(documents({ productType: 'LOAN', productName: ' car LOAN ' }), ['National ID', 'Proof of income', 'Proof of address', 'Signed application', 'Car registration']);
  assert.deepEqual(documents({ productType: 'CARD', productName: 'Platinum' }), ['National ID', 'Signed application', 'Salary statement']);
});

test('items copy the document, required and order from their row', () => {
  assert.deepEqual(checklistFor({ productType: 'CARD', productName: 'Platinum' }, TEMPLATES)[2], { document: 'Salary statement', required: false, sequence: 2 });
});

test('a document listed twice for the deal becomes one item, required if either row requires it', () => {
  const templates = [row('Proof of income', { required: false, sequence: 1 }), row('Proof of income', { productName: 'Car loan', sequence: 5 })];
  assert.deepEqual(checklistFor({ productType: 'LOAN', productName: 'Car loan' }, templates), [{ document: 'Proof of income', required: true, sequence: 1 }]);
});

test('no product type, or no matching row, gives no Checklist', () => {
  assert.deepEqual(checklistFor({ productType: null, productName: null }, TEMPLATES), []);
  assert.deepEqual(checklistFor({ productType: 'OTHER', productName: null }, TEMPLATES), []);
});

test('a Checklist is complete when every required item is received; optional items do not count', () => {
  assert.equal(isChecklistComplete([{ required: true, received: true }, { required: false, received: false }]), true);
  assert.equal(isChecklistComplete([{ required: true, received: true }, { required: true, received: false }]), false);
});

test('a deal whose product needs no documents has nothing missing', () => {
  assert.equal(isChecklistComplete([]), true);
});
