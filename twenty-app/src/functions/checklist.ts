// Checklists (Phase 1a spec 5.6): the deal's items from the Checklist templates when it reaches
// Application, and its checklistComplete flag as items change. The decisions are in logic/checklist.ts.
import { checklistFor, isChecklistComplete, type TemplateRow } from '../logic/checklist';
import { gql, nodes } from './crm';

type Item = { required: boolean; received: boolean };
const readItems = async (opportunityId: string): Promise<Item[]> =>
  nodes<Item>(
    (await gql('query($id: UUID!) { checklistItems(filter: { opportunityId: { eq: $id } }, first: 200) { edges { node { required received } } } }', { id: opportunityId }))
      .checklistItems,
  );

/** Sets the deal's checklistComplete from its items, if it changed. */
export async function syncChecklistComplete(opportunityId: string): Promise<{ checklistComplete: boolean } | { outcome: 'skipped'; reason: string }> {
  const answer = await gql('query($id: UUID!) { opportunities(filter: { id: { eq: $id } }) { edges { node { id checklistComplete } } } }', { id: opportunityId });
  const [deal] = nodes<{ id: string; checklistComplete: boolean | null }>(answer.opportunities);
  if (!deal) return { outcome: 'skipped', reason: 'no opportunity' };
  const complete = isChecklistComplete(await readItems(opportunityId));
  if (complete !== !!deal.checklistComplete) {
    await gql('mutation($id: UUID!, $data: OpportunityUpdateInput!) { updateOpportunity(id: $id, data: $data) { id } }', { id: deal.id, data: { checklistComplete: complete } });
  }
  return { checklistComplete: complete };
}

/**
 * On reaching Application: one item per matching template row. A deal that already has a Checklist
 * (it was at Application before) keeps it, so ticks are never lost.
 */
export async function createChecklist(opportunityId: string): Promise<Record<string, unknown>> {
  const answer = await gql(
    `query($id: UUID!) {
      opportunities(filter: { id: { eq: $id } }) { edges { node { id stage productType productName } } }
      checklistItems(filter: { opportunityId: { eq: $id } }, first: 1) { totalCount }
      checklistTemplates(first: 500) { edges { node { document productType productName required sequence } } }
    }`,
    { id: opportunityId },
  );
  const [deal] = nodes<{ id: string; stage: string; productType: string | null; productName: string | null }>(answer.opportunities);
  if (!deal || deal.stage !== 'APPLICATION') return { outcome: 'skipped', reason: 'not at Application' };
  if (answer.checklistItems.totalCount > 0) return { outcome: 'skipped', reason: 'already has a Checklist' };

  const items = checklistFor(deal, nodes<TemplateRow>(answer.checklistTemplates));
  // One request for all of them: the Checklist appears whole, never half made.
  if (items.length) {
    await gql('mutation($data: [ChecklistItemCreateInput!]!) { createChecklistItems(data: $data) { id } }', {
      data: items.map((item) => ({ ...item, received: false, opportunityId: deal.id })),
    });
  }
  return { items: items.length, ...(await syncChecklistComplete(deal.id)) };
}
