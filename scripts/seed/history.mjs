// About three months of worked records for the reports (Phase 1b spec 7): deals with their Contact
// attempts, closed Cases and finished Work orders, with the times the App would have written. All of
// it is generated. Pure; load-history.mjs reads the calendar and loads the result.
//
// The working-hours arithmetic is the App's own, so the minutes and deadlines here agree with it.
import { createHash } from 'node:crypto';
import { addWorkingHours, workingHoursBetween } from '../../twenty-app/src/logic/working-hours.ts';
import { LEAD_SOURCES, CASE_TYPES, PRODUCTS, createRng } from './generate.mjs';

const DEALS = 400;
const CASES = 200;
const DAYS = 90;
const FAILED_LIMIT = 3;
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const OFFICERS = { LOAN: ['loans1@crm.test', 'loans2@crm.test'], CARD: ['cards1@crm.test', 'cards2@crm.test'] };
const AGENTS = ['service1@crm.test', 'service2@crm.test', 'service3@crm.test'];
const BACK_OFFICE = ['backoffice1@crm.test', 'backoffice2@crm.test'];
const CARD_OPERATIONS = ['cardops1@crm.test', 'cardops2@crm.test'];
const OUTCOMES = [['NO_ANSWER', 30], ['WRONG_NUMBER', 4], ['CALL_BACK', 24], ['NOT_INTERESTED', 12], ['QUALIFIED', 30]];
const REACHED = new Set(['CALL_BACK', 'NOT_INTERESTED', 'QUALIFIED']);
const LOST_REASONS = [['CHOSE_COMPETITOR', 50], ['NOT_ELIGIBLE', 30], ['OTHER', 20]];
const PRODUCT_LABEL = { LOAN: 'Khoản vay', CARD: 'Thẻ' };

/** The same key always gives the same id (in the form of a UUID v4), so a second load finds its records. */
export const idOf = (key) => {
  const hex = createHash('sha256').update(`crm-seed-history:${key}`).digest('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
};

/** Customers the history may use: in no seeded Lead or Case, and with no account the Funded scan could take for a new one. */
export function historyCustomers({ customers, financialAccounts, leads, cases, businessDate }) {
  const used = new Set([...leads.map((l) => l.body.phone), ...cases.flatMap((c) => Object.values(c.body.person))]);
  const usedNationalIds = new Set(leads.map((l) => l.body.nationalId).filter(Boolean));
  const since = new Date(Date.parse(businessDate) - (DAYS + 30) * DAY).toISOString().slice(0, 10);
  const recent = new Set(financialAccounts.filter((a) => a.opened_date >= since).map((a) => a.customer_id));
  return customers.filter((c) => !used.has(c.phone) && !used.has(c.customer_id) && !usedNationalIds.has(c.national_id) && !recent.has(c.customer_id));
}

/**
 * @param settings the CRM's own: `calendar`, `holidays` (Set of dates), `leadHours` by source,
 *   `caseHours` by type, `workOrderHours` and `urgentHours`.
 * Owners are e-mail addresses, customers their customer id and accounts their number: the loader
 * turns them into record ids.
 */
export function generateHistory({ seed, data, settings }) {
  const rng = createRng(seed + 1);
  const { calendar, holidays } = settings;
  // The end of the business day in Vietnam: nothing here happened after it.
  const end = Date.parse(`${data.businessDate}T10:00:00Z`);
  const add = (at, hours) => addWorkingHours(new Date(at), hours, calendar, holidays).getTime();
  const between = (from, to) => workingHoursBetween(new Date(from), new Date(to), calendar, holidays);
  const iso = (at) => new Date(at).toISOString();
  const hours = (min, max) => min + rng.next() * (max - min);
  const startedWithin = (days) => end - Math.floor(rng.next() * days * DAY);

  const pool = rng.shuffled(historyCustomers(data));
  const accounts = Map.groupBy(data.financialAccounts.filter((a) => !a.rejectReason), (a) => a.customer_id);
  const opportunities = [];
  const contactAttempts = [];

  for (let i = 0; i < DEALS; i++) {
    const key = `seed-history-deal-${String(i + 1).padStart(4, '0')}`;
    const customer = pool[i % pool.length];
    const held = accounts.get(customer.customer_id) ?? [];
    // Of a product the customer holds, so a Funded deal has an account to name.
    const productType = held.length ? rng.pick(held).product_type : 'LOAN';
    const [productName, minMillions, maxMillions] = rng.pick(PRODUCTS[productType]);
    const source = rng.weightedEntry(LEAD_SOURCES)[0];
    const [first, second] = rng.shuffled(OFFICERS[productType]);
    const createdAt = startedWithin(DAYS);
    const assignedAt = Math.min(createdAt + rng.int(3, 90) * 1000, end);
    const limit = settings.leadHours[source];
    const dueAt = limit === undefined ? null : add(assignedAt, limit);
    const late = rng.chance(0.18) && dueAt !== null && dueAt < end;

    const deal = {
      id: idOf(key), requestId: key, createdAt: iso(createdAt),
      name: `${PRODUCT_LABEL[productType]} · ${customer.full_name}`,
      customer: customer.customer_id, owner: late ? second : first, stage: 'NEW',
      productType, productName, amount: rng.int(minMillions, maxMillions) * 1_000_000, source,
      firstAssignedAt: iso(assignedAt), reassignedOnce: late, failedAttempts: 0, checklistComplete: false,
    };
    const reach = (stage, field, at) => {
      deal.stage = stage;
      if (field) deal[field] ??= iso(at);
    };
    const lose = (reason, at) => Object.assign(deal, { lostFromStage: deal.stage, stage: 'LOST', lostAt: iso(at), lostReason: reason, nextActionAt: null });

    // Calls, until the customer qualifies, is lost, or the day ends.
    let at = late ? add(dueAt, hours(0.2, 6)) : add(assignedAt, (limit ?? 4) * hours(0.05, 0.95));
    // Whoever is past their deadline, or never had one, has been called by the end of the day.
    if (at > end && (dueAt === null || dueAt < end)) at = end;
    for (let n = 1; ; n++) {
      if (at > end) {
        // Not called yet: a new Lead still inside its deadline, or one waiting for its next call.
        if (n === 1) Object.assign(deal, { firstContactResult: 'WAITING', firstContactDueAt: iso(dueAt), nextActionAt: iso(dueAt) });
        break;
      }
      const outcome = n > 6 ? 'NOT_INTERESTED' : rng.weightedEntry(OUTCOMES)[0];
      const next = add(at, hours(3, 14));
      contactAttempts.push({
        id: idOf(`${key}-call-${n}`), createdAt: iso(at), attemptedAt: iso(at), deal: key, agent: deal.owner, outcome,
        reached: REACHED.has(outcome), ...(outcome === 'CALL_BACK' ? { callbackAt: iso(next) } : {}),
      });
      if (n === 1) {
        Object.assign(deal, { firstContactAt: iso(at), firstContactMinutes: Math.round(between(assignedAt, at) * 60) });
        if (dueAt !== null) deal.firstContactResult = at <= dueAt ? 'IN_TIME' : 'LATE';
      }
      if (REACHED.has(outcome) && outcome !== 'NOT_INTERESTED') reach('CONTACTED', 'contactedAt', at);
      if (outcome === 'NOT_INTERESTED') { lose('NOT_INTERESTED', at); break; }
      if (outcome === 'QUALIFIED') { walk(deal, add(at, hours(0.2, 6))); break; }
      if (outcome === 'CALL_BACK') deal.nextActionAt = iso(next);
      else {
        deal.nextActionAt = null;
        if (++deal.failedAttempts >= FAILED_LIMIT) { lose('UNREACHABLE', at); break; }
      }
      at = next;
    }

    /** From Qualified on: each step may lose the deal, and stops at the end of the business day. */
    function walk(d, from) {
      d.nextActionAt = null;
      const steps = [
        ['QUALIFIED', 'qualifiedAt', 0, 0.05],
        ['APPLICATION', 'applicationAt', 0.2, 0.25],
        ['IN_ASSESSMENT', null, 0.12, 0.3],
        ['APPROVED', 'approvedAt', 0.05, 0],
        ['FUNDED', 'fundedAt', 0.08, 0],
      ];
      let when = from;
      for (const [stage, field, lost] of steps) {
        if (when > end) return;
        if (rng.chance(lost)) return lose(rng.weightedEntry(LOST_REASONS)[0], when);
        if (stage === 'APPROVED' && rng.chance(0.2)) return reach('DECLINED', 'declinedAt', when);
        reach(stage, field, when);
        if (stage === 'IN_ASSESSMENT') d.checklistComplete = true;
        when = add(when, hours(4, 40));
      }
      const account = held.find((a) => a.product_type === productType && !a.taken);
      if (account) {
        account.taken = true;
        d.accountNo = account.account_no;
      }
    }
    opportunities.push(deal);
  }
  for (const list of accounts.values()) for (const a of list) delete a.taken;

  const cases = [];
  const workOrders = [];
  for (let i = 0; i < CASES; i++) {
    const key = `seed-history-case-${String(i + 1).padStart(4, '0')}`;
    const customer = pool[(DEALS + i) % pool.length];
    const [caseType, , subjects] = rng.weightedEntry(CASE_TYPES);
    const subject = rng.pick(subjects);
    const limit = settings.caseHours[caseType] ?? 16;
    const openedAt = startedWithin(DAYS);
    const reopened = rng.chance(0.06);
    const clockStartedAt = reopened ? add(openedAt, limit * hours(0.5, 2)) : null;
    const start = clockStartedAt ?? openedAt;
    const paused = rng.chance(0.15) ? hours(1, 8) : 0;
    const dueAt = add(start, limit + paused);
    const inTime = rng.chance(0.82);
    const closedAt = inTime ? add(start, (limit + paused) * hours(0.1, 0.95)) : add(dueAt, limit * hours(0.05, 0.8));
    // Its month is not over yet: such a Case would still be open, and `make seed` has open ones.
    if (closedAt > end) continue;
    const cardGone = subject === 'Khách báo mất thẻ' ? rng.pick(['LOST', 'STOLEN']) : null;
    const withWork = cardGone || rng.chance(caseType === 'REQUEST' ? 0.5 : 0.15);
    const id = idOf(key);
    cases.push({
      id, requestId: key, createdAt: iso(openedAt), openedAt: iso(openedAt), customer: customer.customer_id, owner: rng.pick(AGENTS),
      subject, caseType, status: 'CLOSED', dueAt: iso(dueAt), closedAt: iso(closedAt), closedInTime: closedAt <= dueAt, overdue: closedAt > dueAt, warned: closedAt > dueAt,
      pausedMinutes: Math.round(paused * 60), reopenedCount: reopened ? 1 : 0, clockStartedAt: clockStartedAt && iso(clockStartedAt),
      ...(caseType === 'CARD_REQUEST' ? { cardRequestReason: cardGone ?? 'OTHER' } : {}),
      resolution: withWork ? 'REFERRED_TO_BACK_OFFICE' : rng.weighted(['ANSWERED', 'FIXED', 'NO_ACTION_NEEDED'], [50, 35, 15]),
      cause: rng.weighted(['CUSTOMER_QUESTION', 'PROCESS_ERROR', 'SYSTEM_ERROR', 'STAFF_BEHAVIOUR', 'OTHER'], caseType === 'COMPLAINT' ? [10, 40, 20, 20, 10] : [60, 15, 10, 3, 12]),
    });
    if (!withWork) continue;
    // Raised soon after the Case and finished before it closed.
    const worked = between(openedAt, closedAt);
    const raisedAt = cardGone ? openedAt + MINUTE : add(openedAt, worked * hours(0.05, 0.3));
    const finishedAt = cardGone ? Math.min(raisedAt + rng.int(8, 80) * MINUTE, closedAt) : add(raisedAt, between(raisedAt, closedAt) * hours(0.3, 0.95));
    const workDueAt = cardGone ? raisedAt + settings.urgentHours * 60 * MINUTE : add(raisedAt, settings.workOrderHours);
    workOrders.push({
      id: idOf(`${key}-work`), createdAt: iso(raisedAt), case: id, team: cardGone ? 'Card operations' : 'Back office', owner: rng.pick(cardGone ? CARD_OPERATIONS : BACK_OFFICE),
      workType: cardGone ? 'BLOCK_CARD' : 'SYSTEM_CHANGE', urgent: !!cardGone, status: 'DONE', subject,
      description: cardGone ? 'Khách báo mất thẻ hoặc bị đánh cắp thẻ.' : 'Cập nhật theo đề nghị của khách hàng.',
      result: cardGone ? 'Đã khoá thẻ.' : 'Đã cập nhật trên hệ thống.', dueAt: iso(workDueAt), finishedAt: iso(finishedAt), overdue: finishedAt > workDueAt,
    });
  }
  return { opportunities, contactAttempts, cases, workOrders };
}
