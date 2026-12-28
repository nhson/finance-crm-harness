// What `make apply` sets up in Twenty beyond the App's own fields (issue #4), read back from
// Twenty's metadata API.
import { inject, describe, expect, it } from 'vitest';
import { metadata } from './twenty-users.js';

type Objects = {
  objects: { edges: { node: { id: string; nameSingular: string; fields: { edges: { node: { id: string; name: string; options: any[] | null } }[] } } }[] };
};

const objects = () =>
  metadata<Objects>(
    '{ objects(paging:{first:200}) { edges { node { id nameSingular fields(paging:{first:300}) { edges { node { id name options } } } } } } }',
  ).then((d) => new Map(d.objects.edges.map(({ node }) => [node.nameSingular, node])));

describe('workspace configuration', () => {
  it('offers the Opportunity stages of the spec, in order', async () => {
    const stage = (await objects()).get('opportunity')!.fields.edges.find((f) => f.node.name === 'stage')!.node;

    const active = stage.options!.filter((o) => o.isActive !== false).sort((a, b) => a.position - b.position);

    expect(active.map((o) => o.label)).toEqual([
      'Mới', 'Đã liên hệ', 'Đủ điều kiện', 'Nộp hồ sơ', 'Đang thẩm định', 'Đã duyệt', 'Bị từ chối', 'Đã giải ngân', 'Không thành công',
    ]);
  });

  it('hides Companies from navigation', async () => {
    const companyId = (await objects()).get('company')!.id;
    const { navigationMenuItems } = await metadata<{ navigationMenuItems: { targetObjectMetadataId: string | null; isActive: boolean }[] }>(
      '{ navigationMenuItems { targetObjectMetadataId isActive } }',
    );

    expect(navigationMenuItems.filter((i) => i.targetObjectMetadataId === companyId && i.isActive)).toEqual([]);
  });

  it('has a "People to review" view of People flagged needsReview, in the sidebar', async () => {
    const person = (await objects()).get('person')!;
    const needsReviewId = person.fields.edges.find((f) => f.node.name === 'needsReview')!.node.id;
    const data = await metadata<{
      getViews: { id: string; name: string; objectMetadataId: string; viewFilters: { fieldMetadataId: string; operand: string; value: unknown }[] }[];
      navigationMenuItems: { viewId: string | null; isActive: boolean }[];
    }>('{ getViews { id name objectMetadataId viewFilters { fieldMetadataId operand value } } navigationMenuItems { viewId isActive } }');

    const view = data.getViews.find((v) => v.name === 'People to review');

    expect(view).toMatchObject({ objectMetadataId: person.id, viewFilters: [{ fieldMetadataId: needsReviewId, operand: 'IS', value: true }] });
    expect(data.navigationMenuItems.some((i) => i.viewId === view!.id && i.isActive)).toBe(true);
  });

  describe('the saved views of spec 4.5, each in the sidebar', () => {
    type View = {
      id: string;
      name: string;
      type: string;
      objectMetadataId: string;
      mainGroupByFieldMetadataId: string | null;
      kanbanAggregateOperation: string | null;
      kanbanAggregateOperationFieldMetadataId: string | null;
      viewFilters: { fieldMetadataId: string; operand: string; value: unknown; viewFilterGroupId: string | null }[];
      viewFilterGroups: { id: string; logicalOperator: string; parentViewFilterGroupId: string | null }[];
    };
    const load = async () => {
      const all = await objects();
      const data = await metadata<{ getViews: View[]; navigationMenuItems: { viewId: string | null; isActive: boolean }[] }>(
        '{ getViews { id name type objectMetadataId mainGroupByFieldMetadataId kanbanAggregateOperation kanbanAggregateOperationFieldMetadataId viewFilters { fieldMetadataId operand value viewFilterGroupId } viewFilterGroups { id logicalOperator parentViewFilterGroupId } } navigationMenuItems { viewId isActive } }',
      );
      const field = (object: string, name: string) => all.get(object)!.fields.edges.find((f) => f.node.name === name)!.node.id;
      const view = (name: string) => {
        const found = data.getViews.find((v) => v.name === name);
        expect(found, name).toBeDefined();
        expect(data.navigationMenuItems.some((i) => i.viewId === found!.id && i.isActive), `${name} in the sidebar`).toBe(true);
        return found!;
      };
      // The filters as readable triples: field name, operand, value.
      const filters = (object: string, v: View) => {
        const names = new Map(all.get(object)!.fields.edges.map((f) => [f.node.id, f.node.name]));
        return v.viewFilters.map((f) => [names.get(f.fieldMetadataId), f.operand, f.value]);
      };
      return { all, view, field, filters };
    };
    const me = JSON.stringify({ isCurrentWorkspaceMemberSelected: true, selectedRecordIds: [] });
    const openLeads = ['stage', 'IS', JSON.stringify(['NEW', 'CONTACTED'])];
    const notClosed = ['status', 'IS_NOT', JSON.stringify(['CLOSED'])];

    it('Unassigned leads and My leads: New and Contacted, by owner', async () => {
      const { view, filters } = await load();

      expect(filters('opportunity', view('Unassigned leads'))).toEqual([openLeads, ['owner', 'IS_EMPTY', ''], ['inImportPool', 'IS', 'false']]);
      // Imported Leads wait in their own view (Phase 1b spec 5.3).
      expect(filters('opportunity', view('Import pool'))).toEqual([['inImportPool', 'IS', 'true'], ['owner', 'IS_EMPTY', ''], openLeads]);
      expect(filters('opportunity', view('My leads'))).toEqual([openLeads, ['owner', 'IS', me]]);
    });

    it('Complaints register: every complaint, open or closed (Phase 1b spec 5.8)', async () => {
      const { view, filters } = await load();
      expect(filters('case', view('Complaints register'))).toEqual([['caseType', 'IS', JSON.stringify(['COMPLAINT'])]]);
    });

    it('Waiting for documents: deals at Application with an incomplete Checklist (Phase 1b spec 5.8)', async () => {
      const { view, filters } = await load();
      expect(filters('opportunity', view('Waiting for documents'))).toEqual([['stage', 'IS', JSON.stringify(['APPLICATION'])], ['checklistComplete', 'IS', 'false']]);
    });

    it('Overdue cases: open Cases marked overdue (spec 5.7)', async () => {
      const { view, filters } = await load();
      expect(filters('case', view('Overdue cases'))).toEqual([notClosed, ['overdue', 'IS', 'true']]);
    });

    it('the pipeline boards: kanban by stage, one product type each, summing the amount; My pipeline only mine', async () => {
      const { view, field, filters } = await load();
      const product = (p: string) => ['productType', 'IS', JSON.stringify([p])];

      for (const [name, wanted] of [
        ['Team pipeline: Loans', [product('LOAN')]],
        ['Team pipeline: Cards', [product('CARD')]],
        ['My pipeline: Loans', [product('LOAN'), ['owner', 'IS', me]]],
        ['My pipeline: Cards', [product('CARD'), ['owner', 'IS', me]]],
      ] as const) {
        const board = view(name);
        expect(board.type).toBe('KANBAN');
        expect(board.mainGroupByFieldMetadataId).toBe(field('opportunity', 'stage'));
        expect(board.kanbanAggregateOperation).toBe('SUM');
        expect(board.kanbanAggregateOperationFieldMetadataId).toBe(field('opportunity', 'amount'));
        expect(filters('opportunity', board)).toEqual(wanted);
      }
      expect(view('Pipeline list').type).toBe('TABLE');
      expect(filters('opportunity', view('Pipeline list'))).toEqual([]);
    });

    it('Missing data: being worked without an amount or product type, or Lost without a reason', async () => {
      // Qualified to Funded: a Lead lost early never needed an amount.
      const worked = JSON.stringify(['QUALIFIED', 'APPLICATION', 'IN_ASSESSMENT', 'APPROVED', 'DECLINED', 'FUNDED']);
      const { view, filters } = await load();
      const missing = view('Missing data');
      const root = missing.viewFilterGroups.find((g) => g.parentViewFilterGroupId === null)!;
      const branches = missing.viewFilterGroups.filter((g) => g.parentViewFilterGroupId === root.id);
      const inBranch = (id: string) => filters('opportunity', { ...missing, viewFilters: missing.viewFilters.filter((f) => f.viewFilterGroupId === id) });

      expect(root.logicalOperator).toBe('OR');
      expect(branches.map((b) => b.logicalOperator)).toEqual(['AND', 'AND', 'AND']);
      expect(branches.map((b) => inBranch(b.id)).sort()).toEqual(
        [
          [['stage', 'IS', worked], ['amount', 'IS_EMPTY', '']],
          [['stage', 'IS', worked], ['productType', 'IS_EMPTY', '']],
          [['stage', 'IS', JSON.stringify(['LOST'])], ['lostReason', 'IS_EMPTY', '']],
        ].sort(),
      );
    });

    it('Unassigned cases, My cases and Cases without a Person', async () => {
      const { view, filters } = await load();

      expect(filters('case', view('Unassigned cases'))).toEqual([notClosed, ['owner', 'IS_EMPTY', '']]);
      expect(filters('case', view('My cases'))).toEqual([notClosed, ['owner', 'IS', me]]);
      expect(filters('case', view('Cases without a Person'))).toEqual([['person', 'IS_EMPTY', '']]);
    });

    it('Cases missing close data is retired: the Change status button asks for both (ADR 0018)', async () => {
      const { views } = await metadata<{ views: { name: string }[] }>('{ views: getViews { name } }');
      expect(views.map((v) => v.name)).not.toContain('Cases missing close data');
    });
  });
});
