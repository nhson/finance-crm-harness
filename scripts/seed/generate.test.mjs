// The seed's data (issue #12, spec section 6), checked without a stack: run with `node --test`.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { REJECT_REASONS, generateSeed } from './generate.mjs';

const BUSINESS_DATE = '2026-12-03';
const seed = generateSeed({ seed: 2026, businessDate: BUSINESS_DATE });

const MOBILE = /^0[35789]\d{8}$/;
const isRealDate = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value) && new Date(`${value}T00:00:00Z`).toISOString().startsWith(value);
const byId = new Map(seed.customers.map((c) => [c.customer_id, c]));
const phoneOwners = new Map(seed.customers.map((c) => [c.phone, c]));
const nationalIdOwners = new Map(seed.customers.filter((c) => c.national_id).map((c) => [c.national_id, c]));

describe('the seed', () => {
  it('is the same every time for the same seed and business date', () => {
    assert.deepEqual(generateSeed({ seed: 2026, businessDate: BUSINESS_DATE }), seed);
    assert.notDeepEqual(generateSeed({ seed: 7, businessDate: BUSINESS_DATE }).customers[0], seed.customers[0]);
  });

  describe('Daily Extract: customers', () => {
    it('has 1,000 customers with unique IDs, valid unique phones and unique national IDs', () => {
      assert.equal(seed.customers.length, 1000);
      assert.equal(byId.size, 1000);
      assert.equal(phoneOwners.size, 1000);
      for (const c of seed.customers) {
        assert.match(c.phone, MOBILE);
        assert.ok(c.full_name.split(' ').length >= 2);
        if (c.national_id) assert.match(c.national_id, /^\d{12}$/);
        if (c.date_of_birth) assert.ok(isRealDate(c.date_of_birth));
      }
      assert.equal(nationalIdOwners.size, seed.customers.filter((c) => c.national_id).length);
    });
  });

  describe('Daily Extract: Financial Accounts', () => {
    const good = seed.financialAccounts.filter((a) => !a.rejectReason);
    const bad = seed.financialAccounts.filter((a) => a.rejectReason);

    it('has about 1,400 good accounts on known customers, about 10% past due', () => {
      assert.equal(good.length, 1400);
      assert.equal(new Set(seed.financialAccounts.map((a) => a.account_no)).size, seed.financialAccounts.length);
      for (const a of good) {
        assert.ok(byId.has(a.customer_id));
        assert.ok(['LOAN', 'CARD'].includes(a.product_type));
        assert.ok(['ACTIVE', 'CLOSED', 'WRITTEN_OFF'].includes(a.status));
        assert.ok(Number(a.outstanding_balance) >= 0);
        for (const date of [a.next_due_date, a.last_payment_date, a.opened_date].filter(Boolean)) assert.ok(isRealDate(date), date);
      }
      const pastDue = good.filter((a) => Number(a.days_past_due) > 0).length / good.length;
      assert.ok(pastDue > 0.08 && pastDue < 0.12, `${pastDue} past due`);
    });

    it('has 10 bad records the facade will refuse: unknown customer, negative balance, bad date', () => {
      assert.equal(bad.length, 10);
      assert.deepEqual(
        bad.map((a) => a.rejectReason).sort(),
        ['bad date', 'bad date', 'bad date', 'negative balance', 'negative balance', 'negative balance', 'unknown customer', 'unknown customer', 'unknown customer', 'unknown customer'],
      );
      for (const a of bad.filter((a) => a.rejectReason === REJECT_REASONS.unknownCustomer)) assert.ok(!byId.has(a.customer_id));
      for (const a of bad.filter((a) => a.rejectReason === REJECT_REASONS.negativeBalance)) assert.ok(Number(a.outstanding_balance) < 0);
      for (const a of bad.filter((a) => a.rejectReason === REJECT_REASONS.badDate)) assert.ok(!isRealDate(a.next_due_date));
    });
  });

  describe('Leads', () => {
    it('has 300 Leads with unique Idempotency-Keys and valid phones', () => {
      assert.equal(seed.leads.length, 300);
      assert.equal(new Set(seed.leads.map((l) => l.key)).size, 300);
      for (const { body } of seed.leads) assert.match(body.phone, MOBILE);
    });

    it('has 20 whose phone belongs to a customer, with nothing that contradicts them: existing', () => {
      const existing = seed.leads.filter((l) => l.expectedMatch === 'existing');
      assert.equal(existing.length, 20);
      for (const { body } of existing) {
        const owner = phoneOwners.get(body.phone);
        assert.ok(owner);
        assert.ok(body.nationalId === undefined || body.nationalId === owner.national_id);
      }
    });

    it("has 5 whose phone is one customer's and national ID another's: ambiguous", () => {
      const ambiguous = seed.leads.filter((l) => l.expectedMatch === 'ambiguous');
      assert.equal(ambiguous.length, 5);
      for (const { body } of ambiguous) {
        const byPhone = phoneOwners.get(body.phone);
        const byNationalId = nationalIdOwners.get(body.nationalId);
        assert.ok(byPhone && byNationalId && byPhone !== byNationalId);
      }
    });

    it('has the rest on phones and national IDs no customer holds: new', () => {
      const fresh = seed.leads.filter((l) => l.expectedMatch === 'new');
      assert.equal(fresh.length, 275);
      assert.equal(new Set(fresh.map((l) => l.body.phone)).size, 275);
      for (const { body } of fresh) {
        assert.ok(!phoneOwners.has(body.phone));
        if (body.nationalId) assert.ok(!nationalIdOwners.has(body.nationalId));
      }
    });
  });

  describe('Cases', () => {
    const ambiguousPhones = new Set(seed.leads.filter((l) => l.expectedMatch === 'ambiguous').map((l) => l.body.phone));

    it('has 100 Cases, each on one customer and, if any, an account that customer holds', () => {
      assert.equal(seed.cases.length, 100);
      assert.equal(new Set(seed.cases.map((c) => c.key)).size, 100);
      for (const { body } of seed.cases) {
        const customer = body.person.externalId ? byId.get(body.person.externalId) : phoneOwners.get(body.person.phone);
        assert.ok(customer, JSON.stringify(body.person));
        // An ambiguous Lead adds a second Person on that phone, so the phone no longer names one.
        if (body.person.phone) assert.ok(!ambiguousPhones.has(body.person.phone));
        if (body.accountNo) {
          const account = seed.financialAccounts.find((a) => a.account_no === body.accountNo);
          assert.ok(account && !account.rejectReason && account.customer_id === customer.customer_id);
        }
      }
    });
  });
});
