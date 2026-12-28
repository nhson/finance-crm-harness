// What staff see (Phase 1a spec 6, docs/design/phase-1a-ui.md): the colour code, the record pages,
// the menu, and the workspace's name, logo and theme, read back from Twenty.
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { createTestUser, metadata, removeTestUsers, signInAsAdmin, twentyGraphql } from './twenty-users.js';

const adminKey = () => inject('twenty').adminKey;

type Field = { id: string; name: string; options: { value: string; color: string; isActive?: boolean }[] | null };
type ObjectNode = { id: string; nameSingular: string; fields: Field[] };

let objects: Map<string, ObjectNode>;
let fieldNames: Map<string, string>;

beforeAll(async () => {
  const answer = await metadata(
    '{ objects(paging:{first:200}) { edges { node { id nameSingular fields(paging:{first:300}) { edges { node { id name options } } } } } } }',
  );
  objects = new Map(
    answer.objects.edges.map(({ node }: any) => [node.nameSingular, { ...node, fields: node.fields.edges.map((e: any) => e.node) }]),
  );
  fieldNames = new Map([...objects.values()].flatMap((o) => o.fields.map((f) => [f.id, f.name] as const)));
});

describe('the colour code (design 2.3)', () => {
  const PRODUCTS = { LOAN: 'purple', CARD: 'pink' };
  const SOURCES = { WEB_FORM: 'turquoise', HOTLINE: 'lime', REFERRAL: 'gold', PARTNER: 'brown', WALK_IN: 'bronze' };
  const CASE_TYPES = { ENQUIRY: 'turquoise', REQUEST: 'lime', CARD_REQUEST: 'pink', COMPLAINT: 'brown', DISPUTE: 'plum', HARDSHIP: 'gold' };
  const wanted: [string, string, Record<string, string>][] = [
    ['opportunity', 'stage', {
      NEW: 'blue', CONTACTED: 'sky', QUALIFIED: 'sky', APPLICATION: 'sky', IN_ASSESSMENT: 'yellow',
      APPROVED: 'jade', DECLINED: 'red', FUNDED: 'green', LOST: 'red',
    }],
    ['opportunity', 'productType', PRODUCTS],
    ['opportunity', 'source', SOURCES],
    ['opportunity', 'lostReason', { NOT_INTERESTED: 'gray', UNREACHABLE: 'gray', CHOSE_COMPETITOR: 'gray', NOT_ELIGIBLE: 'gray', OTHER: 'gray' }],
    ['opportunity', 'personMatch', { NEW: 'turquoise', EXISTING: 'lime', AMBIGUOUS: 'orange' }],
    ['contactAttempt', 'outcome', { NO_ANSWER: 'orange', WRONG_NUMBER: 'orange', CALL_BACK: 'yellow', NOT_INTERESTED: 'red', QUALIFIED: 'green' }],
    ['case', 'status', { OPEN: 'blue', IN_PROGRESS: 'sky', WAITING_ON_CUSTOMER: 'yellow', WAITING_ON_BACK_OFFICE: 'yellow', CLOSED: 'gray' }],
    ['case', 'cardRequestReason', { LOST: 'red', STOLEN: 'red', OTHER: 'gray' }],
    ['workOrder', 'status', { OPEN: 'blue', IN_PROGRESS: 'sky', DONE: 'green', CANCELLED: 'gray' }],
    ['workOrder', 'workType', { SYSTEM_CHANGE: 'plum', BLOCK_CARD: 'pink' }],
    ['case', 'caseType', CASE_TYPES],
    ['case', 'resolution', { ANSWERED: 'green', FIXED: 'green', REFERRED_TO_BACK_OFFICE: 'yellow', NO_ACTION_NEEDED: 'gray' }],
    ['case', 'cause', { CUSTOMER_QUESTION: 'turquoise', PROCESS_ERROR: 'brown', SYSTEM_ERROR: 'plum', STAFF_BEHAVIOUR: 'purple', OTHER: 'gray' }],
    ['financialAccount', 'productType', PRODUCTS],
    ['financialAccount', 'status', { ACTIVE: 'sky', CLOSED: 'gray', WRITTEN_OFF: 'red' }],
    ['team', 'kind', { SALES: 'purple', SERVICE: 'turquoise', BACK_OFFICE: 'plum', CARD_OPERATIONS: 'pink' }],
    ['deadlinePolicy', 'appliesTo', { LEAD_SOURCE: 'turquoise', CASE_TYPE: 'brown' }],
    ['deadlinePolicy', 'source', SOURCES],
    ['deadlinePolicy', 'caseType', CASE_TYPES],
  ];

  it.each(wanted)('%s.%s', (object, name, colours) => {
    const options = objects.get(object)!.fields.find((f) => f.name === name)!.options!;
    expect(Object.fromEntries(options.filter((o) => o.isActive !== false).map((o) => [o.value, o.color]))).toEqual(colours);
  });
});

describe('the record pages (design 3)', () => {
  type Widget = { title: string; type: string; position: { index: number } | null; configuration: any; conditionalDisplay: any; isActive: boolean };
  type Filter = { field?: string; through?: string; operand: string; value: any };
  let layouts: any[];
  let views: Map<string, { name: string; type: string; fields: string[]; sorts: string[]; filters: Filter[] }>;

  beforeAll(async () => {
    const data = await metadata(`{
      getPageLayouts(pageLayoutType: RECORD_PAGE) { objectMetadataId isSystemSideEffect isFirstTabPinned tabs { title position isActive widgets { title type isActive conditionalDisplay
        position { ... on PageLayoutWidgetVerticalListPosition { index } }
        configuration {
          ... on FieldConfiguration { fieldMetadataId fieldDisplayMode viewId nestedRelationFieldMetadataId isUIEditable }
          ... on FieldsConfiguration { viewId } } } } }
      getViews { id name type viewFields { fieldMetadataId position isVisible } viewSorts { fieldMetadataId direction } viewFilters { fieldMetadataId relationTargetFieldMetadataId operand value } }
    }`);
    layouts = data.getPageLayouts;
    views = new Map(
      data.getViews.map((v: any) => [v.id, {
        name: v.name,
        type: v.type,
        fields: v.viewFields.filter((f: any) => f.isVisible).sort((a: any, b: any) => a.position - b.position).map((f: any) => fieldNames.get(f.fieldMetadataId)),
        sorts: v.viewSorts.map((s: any) => `${fieldNames.get(s.fieldMetadataId)} ${s.direction}`),
        filters: v.viewFilters.map((f: any) => ({
          field: fieldNames.get(f.fieldMetadataId),
          through: fieldNames.get(f.relationTargetFieldMetadataId),
          operand: f.operand,
          value: typeof f.value === 'string' && f.value.startsWith('{') ? JSON.parse(f.value) : f.value,
        })),
      }]),
    );
  });

  // The page Twenty shows: the App's own, before the one Twenty generates (its front end's rule).
  const page = (object: string) => {
    const own = layouts.filter((l) => l.objectMetadataId === objects.get(object)!.id && !l.isSystemSideEffect);
    expect(own, `one App page for ${object}`).toHaveLength(1);
    // Work takes the full width on a deal; elsewhere the first tab stays beside the others.
    expect(own[0].isFirstTabPinned).toBe(object !== 'opportunity');
    return own[0].tabs
      .filter((t: any) => t.isActive)
      .sort((a: any, b: any) => a.position - b.position)
      .map((t: any) => ({
        title: t.title,
        widgets: t.widgets.filter((w: Widget) => w.isActive).sort((a: Widget, b: Widget) => (a.position?.index ?? 0) - (b.position?.index ?? 0)),
      }));
  };
  const outline = (object: string) => page(object).map((t: any) => [t.title, t.widgets.map((w: Widget) => w.title)]);
  const widget = (object: string, title: string) => {
    const { configuration, conditionalDisplay } = page(object).flatMap((t: any) => t.widgets).find((w: Widget) => w.title === title);
    return { ...configuration, conditionalDisplay, field: fieldNames.get(configuration.fieldMetadataId), view: views.get(configuration.viewId) };
  };
  const PRODUCT_COLUMNS = [
    'accountNo', 'productType', 'productName', 'status', 'outstandingBalance', 'nextDueDate',
    'daysPastDue', 'lastSyncedAt', 'limitOrPrincipal', 'lastPaymentDate',
  ];

  it('Person: Overview, Products, Deals, Cases, Activity', () => {
    expect(outline('person')).toEqual([
      ['Overview', ['Identity', 'Review']],
      ['Products', ['Products']],
      ['Deals', ['Deals']],
      ['Cases', ['Cases']],
      ['Activity', ['Timeline', 'Tasks', 'Notes']],
    ]);
    expect(widget('person', 'Identity').view.fields).toEqual(['name', 'phones', 'emails', 'dateOfBirth', 'nationalId', 'province', 'externalId']);
    expect(widget('person', 'Review')).toMatchObject({
      view: { fields: ['needsReview', 'reviewNote'] },
      conditionalDisplay: { in: [{ var: 'selectedRecords.0.needsReview' }, [true]] },
    });
    expect(widget('person', 'Products')).toMatchObject({ field: 'financialAccounts', fieldDisplayMode: 'TABLE', isUIEditable: false, view: { fields: PRODUCT_COLUMNS, sorts: ['status ASC', 'nextDueDate ASC'] } });
    expect(widget('person', 'Deals').view.sorts).toEqual(['stage ASC', 'createdAt DESC']);
    expect(widget('person', 'Deals').view.fields).toEqual(['name', 'stage', 'productType', 'amount', 'owner', 'nextActionAt']);
    expect(widget('person', 'Cases').view.fields).toEqual(['subject', 'caseType', 'status', 'dueAt', 'overdue', 'owner']);
    expect(widget('person', 'Cases').view.sorts).toEqual(['status ASC', 'openedAt DESC']);
  });

  it('My call list sorts by next action, then oldest first', () => {
    expect([...views.values()].find((v) => v.name === 'My call list')!.sorts).toEqual(['nextActionAt ASC', 'createdAt ASC']);
  });

  it("Opportunity: Work, Deal, the Person's Products read-only, Activity", () => {
    expect(outline('opportunity')).toEqual([
      ['Work', ['Next step', 'Contact attempts', 'Checklist']],
      ['Deal', ['Deal', 'Customer']],
      ['Products', ['Products']],
      ['Activity', ['Timeline', 'Tasks', 'Notes', 'Files']],
    ]);
    expect(widget('opportunity', 'Next step').view.fields).toEqual(['stage', 'nextActionAt', 'firstContactDueAt', 'failedAttempts', 'owner']);
    expect(widget('opportunity', 'Contact attempts')).toMatchObject({ field: 'contactAttempts', view: { fields: ['name', 'outcome', 'attemptedAt', 'callbackAt', 'note', 'agent'], sorts: ['attemptedAt DESC'] } });
    expect(widget('opportunity', 'Checklist')).toMatchObject({
      field: 'checklistItems',
      view: { fields: ['document', 'received', 'required'], sorts: ['sequence ASC'] },
      conditionalDisplay: { in: [{ var: 'selectedRecords.0.stage' }, ['APPLICATION', 'IN_ASSESSMENT', 'APPROVED', 'DECLINED', 'FUNDED', 'LOST']] },
    });
    expect(widget('opportunity', 'Deal').view.fields).toEqual(['productType', 'productName', 'amount', 'source', 'lostReason', 'note', 'checklistComplete', 'reassignedOnce', 'referredBy', 'referralReason', 'financialAccount']);
    expect(widget('opportunity', 'Customer').view.fields).toEqual(['pointOfContact', 'personMatch']);
    const products = widget('opportunity', 'Products');
    expect(products.view.sorts).toEqual(['status ASC', 'nextDueDate ASC']);
    expect(products).toMatchObject({ field: 'pointOfContact', fieldDisplayMode: 'TABLE', isUIEditable: false, view: { fields: PRODUCT_COLUMNS } });
    expect(fieldNames.get(products.nestedRelationFieldMetadataId)).toBe('financialAccounts');
  });

  // Without this filter a table lists every record in the workspace, such as other customers' loans,
  // and a row added in it is not linked to the open record.
  it.each([
    ['person', 'Products', 'holder'],
    ['person', 'Deals', 'pointOfContact'],
    ['person', 'Cases', 'person'],
    ['opportunity', 'Contact attempts', 'opportunity'],
    ['opportunity', 'Checklist', 'opportunity'],
    ['opportunity', 'Products', 'holder'],
    ['case', 'Work orders', 'case'],
  ])('%s page, %s: only the records of the open one', (object, title, field) => {
    expect(widget(object, title).view.filters).toEqual([
      { field, through: undefined, operand: 'IS', value: { selectedRecordIds: [], isCurrentRecordSelected: true } },
    ]);
  });

  it('every related table on a record page is in the list above', () => {
    const tables = ['person', 'opportunity', 'case'].flatMap((object) =>
      page(object).flatMap((t: any) => t.widgets).filter((w: Widget) => w.configuration.fieldDisplayMode === 'TABLE').map((w: Widget) => `${object} ${w.title}`));
    expect(tables.sort()).toEqual(['case Work orders', 'opportunity Checklist', 'opportunity Contact attempts', 'opportunity Products', 'person Cases', 'person Deals', 'person Products']);
  });

  it('Case: Work, Close, Activity', () => {
    expect(outline('case')).toEqual([
      ['Work', ['Card not confirmed as blocked', 'Deadline', 'Case', 'Work orders', 'Description']],
      ['Close', ['Close']],
      ['Activity', ['Timeline', 'Tasks', 'Notes', 'Files']],
    ]);
    expect(widget('case', 'Deadline').view.fields).toEqual(['status', 'dueAt', 'pausedAt', 'overdue', 'warned', 'owner']);
    expect(widget('case', 'Case').view.fields).toEqual(['subject', 'caseType', 'openedAt', 'person', 'financialAccount', 'cardRequestReason']);
    expect(widget('case', 'Card not confirmed as blocked')).toMatchObject({ view: { fields: ['cardRequestReason'] }, conditionalDisplay: { in: [{ var: 'selectedRecords.0.cardNotBlocked' }, [true]] } });
    expect(widget('case', 'Work orders')).toMatchObject({ field: 'workOrders', view: { fields: ['name', 'status', 'dueAt', 'overdue', 'owner', 'result'], sorts: ['status ASC', 'dueAt ASC'] } });
    expect(widget('case', 'Close').view.fields).toEqual(['resolution', 'cause', 'closedAt', 'closedInTime', 'reopenedCount']);
  });
});

describe('the menu and the last views (design 4)', () => {
  it('groups every view in folders by job, in order of daily use', async () => {
    const { navigationMenuItems: items } = await metadata('{ navigationMenuItems { id type name position parentId isActive targetObjectMetadataId } }');
    const folders = ['Service', 'Sales', 'Team', 'My tasks', 'Records', 'Settings'];
    const top = items.filter((i: any) => folders.includes(i.name) && i.isActive).sort((a: any, b: any) => a.position - b.position);
    const inside = (name: string) => {
      const folder = top.find((i: any) => i.name === name);
      return items.filter((i: any) => i.parentId === folder.id).sort((a: any, b: any) => a.position - b.position).map((i: any) => i.name);
    };

    expect(top.map((i: any) => i.name)).toEqual(folders);
    expect(inside('Sales')).toEqual(['My call list', 'My pipeline: Loans', 'My pipeline: Cards', 'My leads', 'Pipeline list']);
    expect(inside('Service')).toEqual(['My cases', 'Unassigned cases', 'Work orders']);
    expect(inside('Team')).toEqual([
      'Leads past first contact', 'Overdue cases', 'Team pipeline: Loans', 'Team pipeline: Cards',
      'Unassigned leads', 'Missing data', 'Import pool', 'Import leads', 'Waiting for documents', 'Sales report', 'Service report', 'Complaints register',
    ]);
    expect(inside('Records')).toEqual(['People to review', 'Cases without a Person']);
    expect(inside('Settings')).toEqual([
      'Teams', 'Team memberships', 'Routing rules', 'Case routing', 'Deadline policies',
      'Working calendar', 'Holidays', 'Checklist templates', 'Sales setting', 'Service setting',
    ]);
    // Above Twenty's own object links that staff see.
    const objectLinks = items.filter((i: any) => i.type === 'OBJECT' && ['person', 'opportunity', 'task', 'note'].some((name) => objects.get(name)!.id === i.targetObjectMetadataId)).map((i: any) => i.position);
    expect(Math.max(...top.map((i: any) => i.position))).toBeLessThan(Math.min(...objectLinks));
    // No view of ours is left loose beside the folders.
    expect(items.filter((i: any) => i.type === 'VIEW' && !i.parentId && i.isActive).map((i: any) => i.name)).toEqual(['My tasks']);
  });

  it('Leads past first contact: open Leads whose first contact is due in the past; My tasks: mine, not done', async () => {
    const { getViews } = await metadata('{ getViews { name viewFilters { fieldMetadataId operand value } viewFields { fieldMetadataId position } } }');
    const view = (name: string) => getViews.find((v: any) => v.name === name);
    const filters = (name: string) => view(name).viewFilters.map((f: any) => [fieldNames.get(f.fieldMetadataId), f.operand, f.value]);
    const columns = (name: string) => [...view(name).viewFields].sort((a, b) => a.position - b.position).map((f) => fieldNames.get(f.fieldMetadataId));

    expect(filters('Leads past first contact')).toEqual([
      ['stage', 'IS', JSON.stringify(['NEW', 'CONTACTED'])],
      ['firstContactDueAt', 'IS_IN_PAST', ''],
    ]);
    expect(columns('Leads past first contact').slice(0, 2)).toEqual(['name', 'firstContactDueAt']);
    expect(filters('My tasks')).toEqual([
      ['assignee', 'IS', JSON.stringify({ isCurrentWorkspaceMemberSelected: true, selectedRecordIds: [] })],
      ['status', 'IS_NOT', JSON.stringify(['DONE'])],
    ]);
    expect(columns('My tasks')).toContain('createdByWorkflow');
  });
});

describe('the workspace (design 7)', () => {
  let adminToken: string;
  beforeAll(async () => {
    adminToken = await signInAsAdmin();
  });
  afterAll(() => removeTestUsers(adminToken));

  it('is named FinCRM with the mark as its logo', async () => {
    const { currentWorkspace } = await metadata('{ currentWorkspace { displayName logo } }');

    expect(currentWorkspace.displayName).toBe('FinCRM');
    const logo = await fetch(new URL(currentWorkspace.logo, inject('twenty').url));
    expect(logo.status).toBe(200);
    const mark = readFileSync(new URL('../../../assets/brand/fincrm-mark.png', import.meta.url));
    expect(Buffer.from(await logo.arrayBuffer()).equals(mark)).toBe(true);
  });

  // The poll may take 30 s, longer than a test's default limit.
  it('gives a new user the light theme, Vietnamese and Vietnamese formats', { timeout: 40_000 }, async () => {
    const { memberId } = await createTestUser(adminToken, 'Sales');
    const settings = async () =>
      (await twentyGraphql('graphql', adminKey(), 'query($id: UUID!) { workspaceMember(filter: { id: { eq: $id } }) { colorScheme locale dateFormat timeFormat numberFormat } }', { id: memberId })).data
        .workspaceMember;

    await expect
      .poll(settings, { timeout: 30_000, interval: 500 })
      .toEqual({ colorScheme: 'Light', locale: 'vi-VN', dateFormat: 'DAY_FIRST', timeFormat: 'HOUR_24', numberFormat: 'DOTS_AND_COMMA' });
  });

  it('lets new staff past the first sign-in pages, without an admin going first', { timeout: 40_000 }, async () => {
    const { token, memberId } = await createTestUser(adminToken, 'Sales');
    const asUser = async (query: string, variables = {}) => {
      const { data, errors } = await twentyGraphql<any>('metadata', token, query, variables);
      expect(errors).toBeUndefined();
      return data;
    };
    // What the pages send: skip connecting a mailbox, then confirm the name.
    await asUser('mutation { skipSyncEmailOnboardingStep { success } }');
    await asUser('mutation($input: UpdateWorkspaceMemberSettingsInput!) { updateWorkspaceMemberSettings(input: $input) }', {
      input: { workspaceMemberId: memberId, update: { name: { firstName: 'An', lastName: 'Nguyễn' } } },
    });
    // INVITE_TEAM here is a page staff cannot leave (scripts/bootstrap-workspace.mjs clears it).
    expect((await asUser('{ currentUser { onboardingStatus } }')).currentUser.onboardingStatus).toBe('COMPLETED');
  });

  it('shows a new user its menu, views, fields and tabs in Vietnamese, and an English reader in English (CM-07)', { timeout: 40_000 }, async () => {
    const names = async (token: string) => {
      const { data, errors } = await twentyGraphql<any>(
        'metadata',
        token,
        `{ getViews { name } navigationMenuItems { name } getPageLayouts { tabs { title } }
          objects(paging: { first: 200 }) { edges { node { nameSingular labelPlural fields(paging: { first: 300 }) { edges { node { name label } } } } } } }`,
      );
      expect(errors).toBeUndefined();
      const cases = data.objects.edges.map((e: any) => e.node).find((o: any) => o.nameSingular === 'case');
      return {
        views: data.getViews.map((v: any) => v.name),
        menu: data.navigationMenuItems.map((i: any) => i.name),
        tabs: data.getPageLayouts.flatMap((l: any) => l.tabs.map((t: any) => t.title)),
        object: cases.labelPlural,
        field: cases.fields.edges.map((e: any) => e.node).find((f: any) => f.name === 'dueAt').label,
      };
    };

    const { token } = await createTestUser(adminToken, 'Service');
    // Vietnamese arrives with the new user's settings, a moment after they join.
    await expect.poll(async () => (await names(token)).object, { timeout: 30_000, interval: 500 }).toBe('Phiếu hỗ trợ');
    const vi = await names(token);
    expect(vi.field).toBe('Hạn xử lý');
    expect(vi.views).toEqual(expect.arrayContaining(['Danh sách gọi của tôi', 'Phiếu của tôi']));
    expect(vi.menu).toEqual(expect.arrayContaining(['Bán hàng', 'Chăm sóc khách hàng']));
    expect(vi.tabs).toEqual(expect.arrayContaining(['Xử lý', 'Đóng phiếu']));

    // The admin key has no language of its own, so it reads the source, English.
    const en = await names(adminKey());
    expect(en.views).toEqual(expect.arrayContaining(['My call list', 'My cases']));
    expect(en).toMatchObject({ object: 'Cases', field: 'Due at' });
  });
});
