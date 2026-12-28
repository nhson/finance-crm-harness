// The Lead import (Phase 1b spec 5.3): reading the file, checking rows, handing out the pool.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseCsv, toCsv } from '../src/logic/csv.ts';
import { anyRoom, planHandOut } from '../src/logic/routing.ts';
import { acceptedRows, buildRows, guessMapping, isAboutTheRow, readRow, refusedRow, rowKey } from '../src/logic/import-rows.ts';
import { LEAD_SOURCE_LABELS, PRODUCT_TYPE_LABELS } from '../src/logic/labels.ts';
import { linkIsGood, signLink } from '../src/logic/signed-link.ts';

test('CSV: quotes, separators and line breaks inside a value', () => {
  assert.deepEqual(parseCsv('a,b\n"Nguyễn, Văn ""An""","dòng 1\ndòng 2"\n'), [['a', 'b'], ['Nguyễn, Văn "An"', 'dòng 1\ndòng 2']]);
});

test('CSV: a byte-order mark, Windows line endings, a last line without one, empty values', () => {
  assert.deepEqual(parseCsv('\ufeffa,b\r\nTrần Thị Đào,\r\n,2'), [['a', 'b'], ['Trần Thị Đào', ''], ['', '2']]);
  assert.deepEqual(parseCsv(''), []);
});

test('CSV: the semicolons and tabs of other Excel versions', () => {
  assert.deepEqual(parseCsv('tên;số\nAn;"1;2"'), [['tên', 'số'], ['An', '1;2']]);
  assert.deepEqual(parseCsv('"a,b,c"\tb\n1\t2'), [['a,b,c', 'b'], ['1', '2']]);
});

test('CSV: what is written is read back', () => {
  const rows = [['Hàng', 'Lý do'], ['2', 'Thiếu "số", điện thoại\n']];
  assert.deepEqual(parseCsv(toCsv(rows)), rows);
  assert.ok(toCsv(rows).startsWith('\ufeff'));
});

test('columns are recognised by their Vietnamese or English headers', () => {
  assert.deepEqual(guessMapping(['STT', 'Họ và tên', 'Số điện thoại', 'Sản phẩm', 'Ghi chú']), { fullName: 1, phone: 2, productType: 3, note: 4 });
  assert.deepEqual(guessMapping(['Phone', 'Full name', 'amount']), { fullName: 1, phone: 0, amount: 2 });
});

test('blank rows and a repeated header are left out, and the others keep their spreadsheet row', () => {
  const table = parseCsv('Họ tên,SĐT\nAn,0912345678\n,\n\nHọ tên,SĐT\nBình,0987654321\n');
  assert.deepEqual(buildRows(table, guessMapping(table[0]!), { productType: 'LOAN', source: 'PARTNER' }), [
    { row: 2, fullName: 'An', phone: '0912345678', productType: 'LOAN', source: 'PARTNER' },
    { row: 6, fullName: 'Bình', phone: '0987654321', productType: 'LOAN', source: 'PARTNER' },
  ]);
});

test("a row's own product comes before the file's", () => {
  const [row] = buildRows([['p'], ['Thẻ']], { productType: 0 }, { productType: 'LOAN' });
  assert.equal(row!.productType, 'Thẻ');
});

const good = { row: 2, fullName: 'Lê Thị Hoa', phone: '0912345678', productType: 'LOAN', source: 'PARTNER' };

test('a row becomes a Lead: words to codes, amounts, and the zero Excel drops', () => {
  assert.deepEqual(readRow({ ...good, productType: 'thẻ tín dụng', source: 'Đối tác', phone: '912345678', nationalId: '1099012345', amount: '50.000.000 đ' }), {
    rejected: { row: 2, code: 'INVALID_NATIONAL_ID', reason: 'Số CCCD không hợp lệ' },
  });
  assert.deepEqual(readRow({ ...good, productType: 'thẻ tín dụng', source: 'Đối tác', phone: '912345678', nationalId: '01099012345', amount: '50.000.000 đ' }), {
    lead: { fullName: 'Lê Thị Hoa', phone: '0912345678', productType: 'CARD', source: 'PARTNER', nationalId: '001099012345', amount: 50_000_000 },
  });
});

test('every label staff see for a product and a source is understood, and so is its code', () => {
  for (const [field, labels] of [['productType', PRODUCT_TYPE_LABELS], ['source', LEAD_SOURCE_LABELS]] as const) {
    for (const [code, label] of Object.entries(labels)) {
      for (const text of [code, label]) {
        const result = readRow({ ...good, [field]: text });
        assert.ok('lead' in result, text);
        assert.equal(result.lead[field], code);
      }
    }
  }
});

test('a row with something missing or wrong says what, never the value', () => {
  const code = (over: object) => (readRow({ ...good, ...over }) as any).rejected?.code;
  assert.equal(code({ fullName: ' ' }), 'MISSING_NAME');
  assert.equal(code({ phone: undefined }), 'MISSING_PHONE');
  assert.equal(code({ productType: 'xe máy' }), 'INVALID_PRODUCT');
  assert.equal(code({ source: 'TikTok' }), 'INVALID_SOURCE');
  for (const amount of ['năm mươi triệu', '50.5', '-3', '1.000.00']) assert.equal(code({ amount }), 'INVALID_AMOUNT', amount);
  assert.deepEqual(refusedRow(7, 'phone'), { row: 7, code: 'INVALID_PHONE', reason: 'Số điện thoại không hợp lệ' });
  assert.equal(refusedRow(7, undefined).code, 'NOT_ACCEPTED');
});

test('the route takes only what the page sends', () => {
  assert.ok(acceptedRows([good, { ...good, row: 3 }]));
  for (const bad of [undefined, [], [{ ...good, row: 1 }], [good, good], [{ ...good, ownerId: 'x' }], [{ ...good, phone: 912 }], Array.from({ length: 5001 }, (_, i) => ({ ...good, row: i + 2 }))]) {
    assert.equal(acceptedRows(bad), undefined);
  }
  assert.ok(rowKey('28c6312e-19f7-4cfe-932e-530212596ff8', 5001).length <= 100);
});

const member = (id: string, over = {}) => ({ id, memberId: `m-${id}`, limit: 10, available: true, lastAssignedAt: null as string | null, createdAt: `2026-01-0${id}T00:00:00Z`, ...over });
const now = new Date('2027-01-04T03:00:00Z');

test('pool Leads go out oldest first, in turn, and stop at the limit less the free places', () => {
  const team = [member('1'), member('2')];
  const open = new Map([['m-1', 3], ['m-2', 4]]);
  const leads = Array.from({ length: 9 }, (_, i) => ({ id: `L${i}` }));
  const plan = planHandOut(leads, () => team, open, 5, now);
  assert.deepEqual(plan.map((p) => [p.lead.id, p.member.id]), [['L0', '1'], ['L1', '2'], ['L2', '1']]);
  assert.deepEqual([...open.values()], [5, 5]);
  assert.equal(anyRoom([team], open, 5), false);
  assert.equal(anyRoom([team], open, 4), true);
});

test('a full Team, an unavailable member or a Lead no rule matches does not hold up the others', () => {
  const full = [member('1', { limit: 5 })];
  const free = [member('2', { available: false }), member('3')];
  const teams: Record<string, any> = { A: full, B: free, C: full, D: undefined };
  const plan = planHandOut(['D', 'A', 'C', 'B'].map((id) => ({ id })), (l) => teams[l.id], new Map(), 5, now);
  assert.deepEqual(plan.map((p) => [p.lead.id, p.member.id]), [['B', '3']]);
});

test('a second page of Leads carries on the turn', () => {
  const team = [member('1'), member('2')];
  const open = new Map<string, number>();
  planHandOut([{ id: 'a' }], () => team, open, 0, now);
  assert.equal(planHandOut([{ id: 'b' }], () => team, open, 0, now)[0]!.member.id, '2');
});

test('a signed link opens its own file for a minute', () => {
  const link = signLink('secret', 'rejects:1', 1_000);
  assert.ok(linkIsGood('secret', 'rejects:1', link.expires, link.signature, 60_000));
  assert.ok(!linkIsGood('secret', 'rejects:1', link.expires, link.signature, 61_001));
  assert.ok(!linkIsGood('secret', 'rejects:2', link.expires, link.signature, 2_000));
  assert.ok(!linkIsGood('other', 'rejects:1', link.expires, link.signature, 2_000));
  assert.ok(!linkIsGood(undefined, 'rejects:1', link.expires, link.signature, 2_000));
  assert.ok(!linkIsGood('secret', 'rejects:1', String(Number(link.expires) + 1), link.signature, 2_000));
  assert.ok(!linkIsGood('secret', 'rejects:1', undefined, undefined, 2_000));
});

test('only a refusal about the row rejects it; a refused key or a facade that is away makes it wait', () => {
  for (const code of ['VALIDATION_FAILED', 'IDEMPOTENCY_CONFLICT', 'INTERNAL_ERROR']) assert.ok(isAboutTheRow(code), code);
  for (const code of ['UNAUTHORIZED', 'FORBIDDEN', 'UPSTREAM_UNAVAILABLE', 'NOT_FOUND']) assert.ok(!isAboutTheRow(code), code);
});
