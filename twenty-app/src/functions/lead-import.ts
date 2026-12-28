// Lead imports (Phase 1b spec 5.3, SA-07; ADR 0017). A manager's page saves the rows; a scheduled run
// sends them to the facade one at a time, and carries on where the last run stopped.
import { randomUUID } from 'node:crypto';
import { toCsv } from '../logic/csv';
import { isRequestId } from '../logic/enter-lead';
import { acceptedRows, BATCH_ROWS, isAboutTheRow, MAX_ROWS, readRow, refusedRow, rowKey, type ImportRow, type Rejection } from '../logic/import-rows';
import { linkIsGood, signLink } from '../logic/signed-link';
import { gql, nodes, notify, teamLeadOrManagers } from './crm';
import { postLead } from './facade';
import { ruleTeam, type Lead } from './lead-routing';
import { callingManager } from './staff';

const MINUTE = 60_000;
/** A run stops taking rows after this; the function's own limit leaves room for the last one. */
const RUN_MS = 4 * MINUTE;
/** How often a run saves its place: at most this many rows are sent again after a crash. */
const SAVE_ROWS = 20;
const SAVE_MS = 10_000;
/** Waits before a row is sent again when the facade or Twenty is briefly too slow to answer (S23). */
const RETRY_AFTER_MS = [3_000, 10_000, 30_000];
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
/** This many rows in a row failing on our side means the facade is broken, not the rows. */
const BROKEN_AFTER = 3;
/** A run that has not saved for this long is presumed dead, and the next one takes over. */
const CLAIM_MS = 3 * MINUTE;
/** An import whose rows were never all saved: its page was closed or its request failed. */
const ABANDONED_MS = 10 * MINUTE;

type Answer = { status: number; body: unknown };
const refuse = (status: number, error: string): Answer => ({ status, body: { error } });
const NOT_ALLOWED = 'Chỉ quản lý được nhập tệp khách tiềm năng.';

const update = (object: 'LeadImport' | 'LeadImportBatch', id: string, data: Record<string, unknown>) =>
  gql(`mutation($id: UUID!, $data: ${object}UpdateInput!) { update${object}(id: $id, data: $data) { id } }`, { id, data });

// ---- The page's routes: for a Manager or Admin only (C13) ----

const IMPORT_FIELDS = 'id fileName status rowCount createdCount matchedCount rejectedCount createdAt finishedAt';

export async function listImports(): Promise<Answer> {
  if (!(await callingManager())) return { status: 200, body: { mayImport: false, imports: [] } };
  const { leadImports } = await gql(`{ leadImports(first: 10, orderBy: [{ createdAt: DescNullsLast }]) { edges { node { ${IMPORT_FIELDS} } } } }`);
  return { status: 200, body: { mayImport: true, imports: nodes(leadImports) } };
}

export type ImportRequest = { requestId: string; fileName: string; rows: ImportRow[] };

export async function startImport(request: ImportRequest | null): Promise<Answer> {
  const manager = await callingManager();
  if (!manager) return refuse(403, NOT_ALLOWED);
  if (!isRequestId(request?.requestId) || typeof request?.fileName !== 'string') return refuse(400, 'Hãy mở lại trang.');
  if (Array.isArray(request.rows) && request.rows.length > MAX_ROWS) return refuse(422, `Tệp có hơn ${MAX_ROWS} hàng. Hãy chia thành các tệp nhỏ hơn.`);
  const rows = acceptedRows(request.rows);
  if (!rows) return refuse(422, 'Tệp không có hàng nào nhập được.');

  // One opened page is one import: a second press, or a retry after a lost answer, finds the first.
  const requestId = `${manager.id}:${request.requestId}`;
  const earlier = await gql('query($r: String!) { leadImports(filter: { requestId: { eq: $r } }) { edges { node { id status } } } }', { r: requestId });
  const [found] = nodes<{ id: string; status: string | null }>(earlier.leadImports);
  if (found) return found.status ? { status: 200, body: { importId: found.id } } : refuse(409, 'Tệp này đang được lưu. Hãy tải lại trang sau ít phút.');

  const { createLeadImport } = await gql('mutation($data: LeadImportCreateInput!) { createLeadImport(data: $data) { id } }', {
    data: { fileName: request.fileName.trim().slice(0, 200) || 'Không tên', importedById: manager.id, rowCount: rows.length, requestId },
  });
  const importId: string = createLeadImport.id;
  for (let start = 0; start < rows.length; start += BATCH_ROWS) {
    const sequence = start / BATCH_ROWS;
    await gql('mutation($data: LeadImportBatchCreateInput!) { createLeadImportBatch(data: $data) { id } }', {
      data: { name: `${importId} ${sequence}`, leadImportId: importId, sequence, rows: rows.slice(start, start + BATCH_ROWS) },
    });
  }
  // Only now may a run take it.
  await update('LeadImport', importId, { status: 'WAITING' });
  return { status: 200, body: { importId } };
}

const linkSubject = (importId: string) => `lead-import-rejects:${importId}`;

/** A link to the rejected rows, good for a minute (spike S20: a link cannot carry the sign-in). */
export async function rejectsLink(request: { importId?: string } | null): Promise<Answer> {
  if (!(await callingManager())) return refuse(403, NOT_ALLOWED);
  const secret = process.env.FACADE_API_KEY;
  if (!request?.importId || !secret) return refuse(400, 'Hãy tải lại trang.');
  const { expires, signature } = signLink(secret, linkSubject(request.importId));
  return { status: 200, body: { path: `/s/lead-import-rejects?import=${encodeURIComponent(request.importId)}&expires=${expires}&signature=${signature}` } };
}

export async function rejectsFile(query: Record<string, string | undefined>): Promise<Answer & { headers?: Record<string, string> }> {
  const importId = query.import ?? '';
  if (!linkIsGood(process.env.FACADE_API_KEY, linkSubject(importId), query.expires, query.signature)) return refuse(403, 'Liên kết đã hết hạn. Hãy lấy liên kết mới trên trang nhập.');
  const { leadImports } = await gql('query($id: UUID!) { leadImports(filter: { id: { eq: $id } }) { edges { node { rejectedRows } } } }', { id: importId });
  const rejected = nodes<{ rejectedRows: Rejection[] | null }>(leadImports)[0]?.rejectedRows ?? [];
  return {
    status: 200,
    headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': 'attachment; filename="hang-bi-loai.csv"', 'cache-control': 'no-store' },
    body: toCsv([['Hàng', 'Mã', 'Lý do'], ...rejected.map((r) => [r.row, r.code, r.reason])]),
  };
}

// ---- The scheduled run ----

type Import = { id: string; fileName: string; importedById: string | null; startedAt: string | null };
type Batch = { id: string; sequence: number; rows: ImportRow[] | null; done: boolean; nextIndex: number | null; createdCount: number | null; matchedCount: number | null; rejectedRows: Rejection[] | null };

/** Another run took the import over. This one must not write its counts. */
class ClaimLost extends Error {}

/**
 * Takes the import for this run, or for another CLAIM_MS if it already holds it. One conditional
 * write, so of two runs at once only one gets it.
 */
async function claim(importId: string, run: string): Promise<boolean> {
  const { updateLeadImports } = await gql(
    `mutation($id: UUID!, $run: String!, $now: DateTime, $data: LeadImportUpdateInput!) { updateLeadImports(
      filter: { and: [{ id: { eq: $id } }, { status: { in: [WAITING, RUNNING] } }, { or: [{ claimedUntil: { is: NULL } }, { claimedUntil: { lt: $now } }, { claim: { eq: $run } }] }] },
      data: $data) { id } }`,
    { id: importId, run, now: new Date().toISOString(), data: { claim: run, claimedUntil: new Date(Date.now() + CLAIM_MS).toISOString(), status: 'RUNNING' } },
  );
  return updateLeadImports.length === 1;
}

async function batchesOf(importId: string): Promise<Batch[]> {
  const { leadImportBatches } = await gql(
    'query($id: UUID!) { leadImportBatches(filter: { leadImportId: { eq: $id } }, first: 50, orderBy: [{ sequence: AscNullsLast }]) { edges { node { id sequence done nextIndex createdCount matchedCount rejectedRows } } } }',
    { id: importId },
  );
  return nodes<Batch>(leadImportBatches);
}

/** The import's counts are always the sum of its batches', so a repeated write changes nothing. */
async function totals(importId: string) {
  const batches = await batchesOf(importId);
  const sum = (of: (b: Batch) => number | null | undefined) => batches.reduce((n, b) => n + (of(b) ?? 0), 0);
  return {
    counts: { createdCount: sum((b) => b.createdCount), matchedCount: sum((b) => b.matchedCount), rejectedCount: sum((b) => b.rejectedRows?.length) },
    rejectedRows: batches.flatMap((b) => b.rejectedRows ?? []),
  };
}

/** Sends one batch from where it stopped. True when it is finished; false to carry on next run. */
async function sendBatch(importId: string, batch: Batch, run: string, stopAt: number): Promise<boolean> {
  const { leadImportBatches } = await gql('query($id: UUID!) { leadImportBatches(filter: { id: { eq: $id } }) { edges { node { rows } } } }', { id: batch.id });
  const rows = nodes<{ rows: ImportRow[] | null }>(leadImportBatches)[0]?.rows ?? [];
  const at = { nextIndex: batch.nextIndex ?? 0, createdCount: batch.createdCount ?? 0, matchedCount: batch.matchedCount ?? 0, rejectedRows: [...(batch.rejectedRows ?? [])] };
  let unsaved = 0;
  let failures = 0;
  let toLink: string[] = [];
  let savedAt = Date.now();
  const save = async (extra: Record<string, unknown> = {}) => {
    if (!(await claim(importId, run))) throw new ClaimLost();
    // The facade may not see imports (spec 3), so the App links the Leads it made. Before the place is
    // saved: rows sent again after a crash are linked again.
    if (toLink.length) {
      await gql('mutation($keys: [String], $data: OpportunityUpdateInput!) { updateOpportunities(filter: { requestId: { in: $keys } }, data: $data) { id } }', { keys: toLink, data: { leadImportId: importId } });
      toLink = [];
    }
    await update('LeadImportBatch', batch.id, { ...at, ...extra });
    await update('LeadImport', importId, (await totals(importId)).counts);
    unsaved = 0;
    savedAt = Date.now();
  };

  for (; at.nextIndex < rows.length; at.nextIndex++) {
    if (Date.now() > stopAt) {
      await save();
      return false;
    }
    if (unsaved >= SAVE_ROWS || Date.now() - savedAt > SAVE_MS) await save();
    const row = rows[at.nextIndex]!;
    const read = readRow(row);
    if ('rejected' in read) {
      at.rejectedRows.push(read.rejected);
      failures = 0;
    } else {
      const send = () => postLead({ ...read.lead, inImportPool: true }, rowKey(importId, row.row));
      let answer = await send();
      for (const wait of RETRY_AFTER_MS) {
        if (answer.ok || answer.code !== 'UPSTREAM_UNAVAILABLE' || Date.now() + wait > stopAt) break;
        // Saved first, which also keeps the import this run's while it waits.
        await save();
        await sleep(wait);
        answer = await send();
      }
      // A failure of ours: once more. If it is only this row, it is set aside rather than stopping the
      // file for ever; if the rows before it failed too, they are all left for a later run.
      if (!answer.ok && answer.code === 'INTERNAL_ERROR') answer = await send();
      failures = !answer.ok && answer.code === 'INTERNAL_ERROR' ? failures + 1 : 0;
      if (failures >= BROKEN_AFTER) {
        console.error(`Lead import ${importId}: the facade failed on ${failures} rows in a row, up to row ${row.row}; trying again next run`);
        at.nextIndex -= failures - 1;
        at.rejectedRows.splice(-(failures - 1));
        await save();
        return false;
      }
      if (!answer.ok && !isAboutTheRow(answer.code)) {
        // Nothing is wrong with the row (Twenty or the facade is away, or the key is refused): the
        // next run sends it again.
        await save();
        return false;
      }
      if (!answer.ok) at.rejectedRows.push(refusedRow(row.row, answer.field));
      else if (answer.match === 'matched') at.matchedCount++;
      else {
        at.createdCount++;
        toLink.push(rowKey(importId, row.row));
      }
    }
    unsaved++;
  }
  // The customers' data is not kept once it is sent.
  await save({ done: true, rows: null });
  return true;
}

/** Who hears that an import is done: the lead of the one Team its Leads go to, else whoever started it. */
async function whoHears(leadImport: Import): Promise<string[]> {
  const leads = new Set<string>();
  for (const productType of ['LOAN', 'CARD']) {
    const { opportunities } = await gql(
      `query($id: UUID!) { opportunities(filter: { and: [{ leadImportId: { eq: $id } }, { productType: { eq: ${productType} } }] }, first: 1) { edges { node { productType source pointOfContact { province } } } } }`,
      { id: leadImport.id },
    );
    const [example] = nodes<Lead>(opportunities);
    const team = example && (await ruleTeam(example));
    if (team?.leadId) leads.add(team.leadId);
  }
  if (leads.size === 1) return [...leads];
  return leadImport.importedById ? [leadImport.importedById] : teamLeadOrManagers(undefined);
}

async function finish(leadImport: Import): Promise<void> {
  const { counts, rejectedRows } = await totals(leadImport.id);
  // The Task comes before Done, and only if there is none yet: a run that dies in between leaves
  // the import to the next one, which then neither forgets the Task nor makes a second.
  const { taskTargets } = await gql('query($id: UUID!) { taskTargets(filter: { targetLeadImportId: { eq: $id } }) { totalCount } }', { id: leadImport.id });
  if (taskTargets.totalCount === 0) {
    await notify({
      title: `Đã nhập xong tệp: ${leadImport.fileName}`,
      body: `Tạo mới ${counts.createdCount} khách tiềm năng, ${counts.matchedCount} khách đã có cơ hội mở, ${counts.rejectedCount} hàng bị loại. Khách mới chờ trong "Kho khách nhập" và được giao dần khi nhân viên còn chỗ. Danh sách hàng bị loại có trên trang "Nhập khách tiềm năng".`,
      assigneeIds: await whoHears(leadImport),
      target: { leadImportId: leadImport.id },
    });
  }
  await update('LeadImport', leadImport.id, { ...counts, rejectedRows, status: 'DONE', finishedAt: new Date().toISOString(), claim: null, claimedUntil: null });
}

/** Imports whose rows were never all saved are closed, and what was saved of them is deleted. */
async function closeAbandoned(): Promise<void> {
  const { leadImports } = await gql('query($before: DateTime) { leadImports(filter: { and: [{ status: { is: NULL } }, { createdAt: { lt: $before } }] }, first: 20) { edges { node { id } } } }', {
    before: new Date(Date.now() - ABANDONED_MS).toISOString(),
  });
  for (const { id } of nodes<{ id: string }>(leadImports)) {
    for (const batch of await batchesOf(id)) await update('LeadImportBatch', batch.id, { rows: null, done: true });
    await update('LeadImport', id, { status: 'FAILED', finishedAt: new Date().toISOString() });
  }
}

/** Sends the waiting imports, oldest first, one at a time, until the run's time is up. */
export async function sendImports(): Promise<{ outcome: string }> {
  const run = randomUUID();
  const stopAt = Date.now() + RUN_MS;
  await closeAbandoned();
  for (;;) {
    const { leadImports } = await gql('{ leadImports(filter: { status: { in: [WAITING, RUNNING] } }, first: 1, orderBy: [{ createdAt: AscNullsLast }]) { edges { node { id fileName importedById startedAt } } } }');
    const [next] = nodes<Import>(leadImports);
    if (!next) return { outcome: 'nothing-waiting' };
    // Another run is sending it. Rows go one at a time, so this one does not start on another import.
    if (!(await claim(next.id, run))) return { outcome: 'busy' };
    try {
      if (!next.startedAt) await update('LeadImport', next.id, { startedAt: new Date().toISOString() });
      for (const batch of (await batchesOf(next.id)).filter((b) => !b.done)) {
        if (await sendBatch(next.id, batch, run, stopAt)) continue;
        await update('LeadImport', next.id, { claimedUntil: null });
        return { outcome: 'to-be-continued' };
      }
      await finish(next);
      console.log(`Lead import ${next.id} finished`);
    } catch (error) {
      if (error instanceof ClaimLost) return { outcome: 'taken-over' };
      throw error;
    }
  }
}
