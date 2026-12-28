// What the Sales and Service reports share on the server (Phase 1b spec 5.8, ADR 0021): the filters, the
// role check, reading a period, and the CSV files behind a signed link. Each report says what it counts.
import { toCsv } from '../logic/csv';
import { MAX_DAYS, periodOf, pieces, type Range } from '../logic/report-figures';
import { linkIsGood, signLink } from '../logic/signed-link';
import { gql, nodes, readAll } from './crm';
import { callingManager, type Member } from './staff';

type Answer = { status: number; body: unknown; headers?: Record<string, string> };
type Given = Record<string, unknown> | null;
const refuse = (status: number, error: string): Answer => ({ status, body: { error } });
const NOT_ALLOWED = 'Chỉ quản lý được xem báo cáo.';

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
/** How many pieces of the period are read at once: the VPS has two processors. */
const AT_ONCE = 3;

export type Filters = { from: string; to: string; teamId?: string; ownerId?: string } & Record<string, string | undefined>;
/** What a report counts from. `about` holds the conditions of its own select filters, ready for a query;
 *  `people` whose records count, undefined for everyone's. */
export type Asked = { filters: Filters; period: Range; about: string[]; people: string[] | undefined };
export type Cell = string | number;

export type Report<F, T extends string> = {
  /** The route's name, which its links are signed for too. */
  route: string;
  teamKind: 'SALES' | 'SERVICE';
  /** Its own select filters: a field, and the labels of the values it may have. */
  selects: Record<string, Record<string, string>>;
  count: (asked: Asked) => Promise<F>;
  /** The staff its rows are about: only their names are sent. */
  staffIn: (figures: F) => (string | null)[];
  /** Each table's file name and its rows, the headings first. */
  tables: Record<T, { file: string; rows: (figures: F, nameOf: (id: string | null, none: string) => string) => Cell[][] }>;
};
/** What a page gets. */
export type Sent<F> = F & { names: Record<string, string>; teams: Member[]; owners: Member[] };

type Staff = { teams: { id: string; name: string; memberIds: string[] }[]; names: Map<string, string> };

async function readStaff(kind: string): Promise<Staff> {
  const answer = await gql(`{
    teams(filter: { kind: { eq: ${kind} } }, first: 100, orderBy: [{ name: AscNullsLast }]) { edges { node { id name leadId memberships(first: 200) { edges { node { memberId } } } } } }
    workspaceMembers(first: 500) { edges { node { id userEmail name { firstName lastName } } } } }`);
  return {
    teams: nodes<any>(answer.teams).map((t) => ({
      id: t.id,
      name: t.name,
      // The Team lead too: what nobody did in time is theirs.
      memberIds: [...nodes<{ memberId: string | null }>(t.memberships).map((m) => m.memberId), t.leadId].filter((id): id is string => !!id),
    })),
    names: new Map(nodes<any>(answer.workspaceMembers).map((m) => [m.id, `${m.name.lastName} ${m.name.firstName}`.trim() || m.userEmail])),
  };
}

function chosenPeople({ teamId, ownerId }: Filters, { teams }: Staff): string[] | undefined {
  const team = teamId ? (teams.find((t) => t.id === teamId)?.memberIds ?? []) : undefined;
  if (!ownerId) return team;
  return !team || team.includes(ownerId) ? [ownerId] : [];
}

/** The filters, checked, or what is wrong with them. Only known values go into a query. */
function readFilters(given: Given, selects: Report<unknown, string>['selects']): { filters: Filters; period: Range } | { problem: string } {
  const period = periodOf(given?.from, given?.to);
  if (!period) return { problem: `Hãy chọn ngày bắt đầu và ngày kết thúc, cách nhau không quá ${MAX_DAYS} ngày.` };
  const filters: Filters = { from: given!.from as string, to: given!.to as string };
  for (const name of ['teamId', 'ownerId', ...Object.keys(selects)]) {
    const value = given![name];
    if (value === undefined || value === null || value === '') continue;
    const known = typeof value === 'string' && (selects[name] ? Object.keys(selects[name]).includes(value) : UUID.test(value));
    if (!known) return { problem: 'Bộ lọc không hợp lệ. Hãy tải lại trang.' };
    filters[name] = value as string;
  }
  return { filters, period };
}

/** Every record of a kind whose `time` is in the period, read a few pieces at once. */
export async function readPeriod<T>(plural: string, time: string, conditions: string[], fields: string, period: Range, people: string[] | undefined): Promise<T[]> {
  const waiting = pieces(period);
  const found: T[][] = [];
  const filter = `filter: { and: [{ ${time}: { gte: $from } }, { ${time}: { lt: $to } }${conditions.map((c) => `, ${c}`).join('')}] }, orderBy: [{ ${time}: AscNullsLast }]`;
  await Promise.all(
    Array.from({ length: AT_ONCE }, async () => {
      for (let piece = waiting.shift(); piece; piece = waiting.shift()) {
        found.push(await readAll<T>(plural, filter, fields, `, $from: DateTime, $to: DateTime${people ? ', $people: [UUID!]' : ''}`, { from: piece.from.toISOString(), to: piece.to.toISOString(), ...(people ? { people } : {}) }));
      }
    }),
  );
  return found.flat();
}

/** The three answers of a report: its figures, a link to one table, and that table as CSV. */
export function reportRoutes<F extends object, T extends string>(report: Report<F, T>) {
  const { route, selects, tables } = report;
  const subject = (query: string) => `${route}:${query}`;

  const countFor = async (filters: Filters, period: Range) => {
    const staff = await readStaff(report.teamKind);
    const about = Object.keys(selects).flatMap((name) => (filters[name] ? [`{ ${name}: { eq: ${filters[name]} } }`] : []));
    return { staff, figures: await report.count({ filters, period, about, people: chosenPeople(filters, staff) }) };
  };

  async function figures(body: Given): Promise<Answer> {
    if (!(await callingManager())) return refuse(403, NOT_ALLOWED);
    const read = readFilters(body, selects);
    if ('problem' in read) return refuse(422, read.problem);
    const { staff, figures } = await countFor(read.filters, read.period);
    const named = (ids: (string | null)[]) => [...new Set(ids)].flatMap((id) => (id && staff.names.has(id) ? [{ id, name: staff.names.get(id)! }] : []));
    const sent: Sent<F> = {
      ...figures,
      names: Object.fromEntries(named(report.staffIn(figures)).map(({ id, name }) => [id, name])),
      teams: staff.teams.map(({ id, name }) => ({ id, name })),
      owners: named(staff.teams.flatMap((t) => t.memberIds)).sort((a, b) => a.name.localeCompare(b.name, 'vi')),
    };
    return { status: 200, body: sent };
  }

  /** A link to one table with these filters, good for a minute (spike S20: a link cannot carry the sign-in). */
  async function link(body: Given): Promise<Answer> {
    if (!(await callingManager())) return refuse(403, NOT_ALLOWED);
    const secret = process.env.FACADE_API_KEY;
    const table = Object.keys(tables).find((name) => name === body?.table);
    const read = readFilters(body, selects);
    if ('problem' in read) return refuse(422, read.problem);
    if (!table || !secret) return refuse(400, 'Hãy tải lại trang.');
    const query = Buffer.from(JSON.stringify({ ...read.filters, table })).toString('base64url');
    const { expires, signature } = signLink(secret, subject(query));
    return { status: 200, body: { path: `/s/${route}-file?q=${query}&expires=${expires}&signature=${signature}` } };
  }

  async function file(query: Record<string, string | undefined>): Promise<Answer> {
    const q = query.q ?? '';
    if (!linkIsGood(process.env.FACADE_API_KEY, subject(q), query.expires, query.signature)) return refuse(403, 'Liên kết đã hết hạn. Hãy lấy liên kết mới trên trang báo cáo.');
    const { table, ...given } = JSON.parse(Buffer.from(q, 'base64url').toString()) as Record<string, unknown> & { table: T };
    const read = readFilters(given, selects);
    if ('problem' in read) return refuse(422, read.problem);
    const { staff, figures } = await countFor(read.filters, read.period);
    const nameOf = (id: string | null, none: string) => (id ? (staff.names.get(id) ?? 'Nhân viên đã rời') : none);
    return {
      status: 200,
      headers: {
        'content-type': 'text/csv; charset=utf-8',
        'content-disposition': `attachment; filename="${tables[table].file}_${read.filters.from}_${read.filters.to}.csv"`,
        'cache-control': 'no-store',
      },
      body: toCsv(tables[table].rows(figures, nameOf)),
    };
  }

  return { figures, link, file };
}
