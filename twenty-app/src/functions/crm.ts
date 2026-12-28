// What the App's logic functions read from and write to Twenty, as the App itself (they run
// with no user: a record event or a schedule). The decisions are in src/logic/, pure and tested.
import { CoreApiClient } from 'twenty-client-sdk/core';
import { MetadataApiClient } from 'twenty-client-sdk/metadata';
import { addWorkingHours, calendarFromRecord, workingHoursBetween, type WorkingCalendar } from '../logic/working-hours';
import { STAGE_LABELS } from '../logic/labels';
import type { Membership } from '../logic/routing';

let records: CoreApiClient | undefined;
let metadata: MetadataApiClient | undefined;

/** A GraphQL request to Twenty's records API (/graphql) as the App. Throws on any error. */
export function gql<T = any>(query: string, variables: Record<string, unknown> = {}): Promise<T> {
  records ??= new CoreApiClient({ runAs: 'application' });
  // The client's raw request: it refreshes the App's token when it expires.
  return (records as any).executeMutationOrThrow({ query, variables });
}

function metadataGql<T = any>(query: string, variables: Record<string, unknown> = {}): Promise<T> {
  metadata ??= new MetadataApiClient({ runAs: 'application' } as any);
  return (metadata as any).executeMutationOrThrow({ query, variables });
}

export const nodes = <T>(connection: { edges: { node: T }[] }) => connection.edges.map((e) => e.node);

const PAGE = 200;

/** Every record of a query, page by page. */
export async function readAll<T>(plural: string, args: string, fields: string, declared = '', variables: Record<string, unknown> = {}): Promise<T[]> {
  const all: T[] = [];
  let after: string | null = null;
  do {
    const answer: any = await gql(
      `query($after: String${declared}) { ${plural}(first: ${PAGE}, after: $after, ${args}) { pageInfo { hasNextPage endCursor } edges { node { ${fields} } } } }`,
      { after, ...variables },
    );
    all.push(...nodes<T>(answer[plural]));
    after = answer[plural].pageInfo.hasNextPage ? answer[plural].pageInfo.endCursor : null;
  } while (after);
  return all;
}

/** Lead stages (GLOSSARY): an Opportunity nobody has worked past first contact. */
export const LEAD_STAGES = ['NEW', 'CONTACTED'];

/**
 * The workspace's Working calendar and Holidays, read once, with `add` giving the moment `hours`
 * working hours from `start` and `between` the working hours from one moment to another. A scan over many records reads them once, not per record.
 */
export async function workingTime(): Promise<{ add: (start: Date, hours: number) => Date; between: (start: Date, end: Date) => number }> {
  const answer = await gql(`{
    workingCalendars(first: 1, orderBy: [{ createdAt: AscNullsLast }]) { edges { node {
      timeZone mondayStart mondayEnd tuesdayStart tuesdayEnd wednesdayStart wednesdayEnd thursdayStart thursdayEnd
      fridayStart fridayEnd saturdayStart saturdayEnd sundayStart sundayEnd } } }
    holidays(first: 500) { edges { node { date } } }
  }`);
  const [calendar] = nodes<Record<string, string | null>>(answer.workingCalendars);
  if (!calendar) throw new Error('No Working calendar: run `make apply` to create the placeholder one');
  const holidays = new Set(nodes<{ date: string }>(answer.holidays).map((h) => h.date.slice(0, 10)));
  const parsed: WorkingCalendar = calendarFromRecord(calendar);
  return { add: (start, hours) => addWorkingHours(start, hours, parsed, holidays), between: (start, end) => workingHoursBetween(start, end, parsed, holidays) };
}

/** The moment `hours` working hours from `start`, by the workspace's Working calendar and Holidays. */
export async function workingDeadline(start: Date, hours: number): Promise<Date> {
  return (await workingTime()).add(start, hours);
}

/** The working hours a Deadline policy gives a Lead source or a Case type, or undefined if none does. */
export async function policyHours(appliesTo: 'LEAD_SOURCE' | 'CASE_TYPE', value: string | null): Promise<{ hours: number; warnAtPercent: number | null } | undefined> {
  if (!value) return undefined;
  const field = appliesTo === 'LEAD_SOURCE' ? 'source' : 'caseType';
  const answer = await gql(
    `query($value: String) { deadlinePolicies(filter: { appliesTo: { eq: ${appliesTo} }, ${field}: { eq: $value } }, first: 1, orderBy: [{ createdAt: AscNullsLast }]) { edges { node { workingHours warnAtPercent } } } }`,
    { value },
  );
  const [policy] = nodes<{ workingHours: number; warnAtPercent: number | null }>(answer.deadlinePolicies);
  return policy ? { hours: policy.workingHours, warnAtPercent: policy.warnAtPercent } : undefined;
}

export type Team = { id: string; name: string; leadId: string | null; memberships: (Membership & { member: { name: { firstName: string; lastName: string } } | null })[] };

export async function readTeam(teamId: string): Promise<Team | undefined> {
  const answer = await gql(
    `query($id: UUID!) { teams(filter: { id: { eq: $id } }) { edges { node { id name leadId memberships(first: 200) { edges { node {
      id memberId limit available lastAssignedAt createdAt member { name { firstName lastName } } } } } } } } }`,
    { id: teamId },
  );
  const [team] = nodes<any>(answer.teams);
  return team && { ...team, memberships: nodes(team.memberships) };
}

/** How many open Leads each member owns. */
export const openLeadCounts = (memberIds: string[]) => openCounts(memberIds, 'opportunities', `stage: { in: [${LEAD_STAGES.join(', ')}] }`);

/** How many open (not Closed) Cases each member owns. */
export const openCaseCounts = (memberIds: string[]) => openCounts(memberIds, 'cases', 'status: { neq: CLOSED }');

/** How many Work orders each member has still to finish. */
export const openWorkOrderCounts = (memberIds: string[]) => openCounts(memberIds, 'workOrders', 'status: { in: [OPEN, IN_PROGRESS] }');

async function openCounts(memberIds: string[], plural: 'opportunities' | 'cases' | 'workOrders', openFilter: string): Promise<Map<string, number>> {
  const counts = new Map<string, number>();
  for (const id of memberIds) {
    const answer = await gql(`query($id: UUID!) { ${plural}(filter: { ownerId: { eq: $id }, ${openFilter} }) { totalCount } }`, { id });
    counts.set(id, answer[plural].totalCount);
  }
  return counts;
}

export async function markAssigned(membershipId: string, at: Date): Promise<void> {
  await gql('mutation($id: UUID!, $at: DateTime) { updateTeamMembership(id: $id, data: { lastAssignedAt: $at }) { id } }', { id: membershipId, at: at.toISOString() });
}

type RoleMembers = { label: string; members: { id: string; name: { firstName: string; lastName: string } }[] };

/** Every role with the members holding it. */
export async function membersByRole(): Promise<RoleMembers[]> {
  const { getRoles } = await metadataGql('{ getRoles { label workspaceMembers { id name { firstName lastName } } } }');
  return getRoles.map((r: any) => ({ label: r.label, members: r.workspaceMembers }));
}

/** Every member holding the Manager role: who hears about a record no rule routes. */
export async function managerIds(): Promise<string[]> {
  return (await membersByRole()).filter((r) => r.label === 'Manager').flatMap((r) => r.members.map((m) => m.id));
}

/**
 * A notice from a workflow (ADR 0013): one Task per assignee, due now unless `dueAt` is given,
 * marked createdByWorkflow and linked to the record it is about.
 */
export async function notify({
  title,
  body,
  assigneeIds,
  dueAt = new Date(),
  target,
}: {
  title: string;
  body: string;
  assigneeIds: string[];
  dueAt?: Date;
  target: { opportunityId?: string; caseId?: string; leadImportId?: string; workOrderId?: string };
}): Promise<number> {
  for (const assigneeId of assigneeIds) {
    const answer = await gql('mutation($data: TaskCreateInput!) { createTask(data: $data) { id } }', {
      data: { title, bodyV2: { markdown: body }, assigneeId, dueAt: dueAt.toISOString(), status: 'TODO', createdByWorkflow: true },
    });
    await gql('mutation($data: TaskTargetCreateInput!) { createTaskTarget(data: $data) { id } }', {
      data: {
        taskId: answer.createTask.id,
        ...(target.opportunityId ? { targetOpportunityId: target.opportunityId } : {}),
        ...(target.caseId ? { targetCaseId: target.caseId } : {}),
        ...(target.workOrderId ? { targetWorkOrderId: target.workOrderId } : {}),
        ...(target.leadImportId ? { targetLeadImportId: target.leadImportId } : {}),
      },
    });
  }
  return assigneeIds.length;
}

/** Notes on the deal who or what moved it, since Twenty credits the App with every stage change. */
export async function noteStageMove(opportunityId: string, from: string, to: string, markdown: string): Promise<void> {
  const note = await gql('mutation($data: NoteCreateInput!) { createNote(data: $data) { id } }', {
    data: { title: `Giai đoạn: ${STAGE_LABELS[from] ?? from} → ${STAGE_LABELS[to] ?? to}`, bodyV2: { markdown } },
  });
  await gql('mutation($data: NoteTargetCreateInput!) { createNoteTarget(data: $data) { id } }', { data: { noteId: note.createNote.id, targetOpportunityId: opportunityId } });
}

/** A moment as staff read it in Task texts and titles: Vietnam time, e.g. "09:30 04/01/2027". */
export const localTime = (iso: string | Date) =>
  new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(iso));

/** Who hears about a record's Team: its lead, or every Manager when it has none (or there is no Team). */
export async function teamLeadOrManagers(team: { leadId: string | null } | undefined): Promise<string[]> {
  return team?.leadId ? [team.leadId] : managerIds();
}

export const memberName = (m: { member: { name: { firstName: string; lastName: string } } | null }) =>
  m.member ? `${m.member.name.lastName} ${m.member.name.firstName}`.trim() : 'một nhân viên';
