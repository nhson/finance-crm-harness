import { AggregateOperations, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD, ViewType } from 'twenty-sdk/define';
import nextActionAt from '../fields/opportunity/next-action-at.field';
import productType from '../fields/opportunity/product-type.field';
import { STAGES } from './opportunity-stages';
import { columns, isMe, isOneOf } from './view-filters';

const opportunity = STD.opportunity.fields;

type Card = 'name' | 'person' | 'amount' | 'nextActionAt' | 'owner';
type BoardIds = { view: string; filter: string; mine?: string; columns: Record<Card, string>; groups: string[] };

const CARD_FIELDS: Record<Card, string> = {
  name: opportunity.name.universalIdentifier,
  person: opportunity.pointOfContact.universalIdentifier,
  amount: opportunity.amount.universalIdentifier,
  nextActionAt: nextActionAt.config.universalIdentifier,
  owner: opportunity.owner.universalIdentifier,
};

/** One product type's Opportunities as a kanban board by stage, with the sum of amount in each
 *  column (spec 6, docs/design/phase-1a-ui.md section 4). With `mine`, only the viewer's own deals,
 *  and no owner on the cards. Each board file passes this to defineView itself: the App's build
 *  finds views by that call in the file. */
export const opportunityBoard = (name: string, icon: string, product: 'LOAN' | 'CARD', ids: BoardIds) => {
  const cards: Card[] = ids.mine ? ['name', 'person', 'amount', 'nextActionAt'] : ['name', 'person', 'amount', 'nextActionAt', 'owner'];
  return {
    universalIdentifier: ids.view,
    name,
    objectUniversalIdentifier: STD.opportunity.universalIdentifier,
    type: ViewType.KANBAN,
    icon,
    mainGroupByFieldMetadataUniversalIdentifier: opportunity.stage.universalIdentifier,
    kanbanAggregateOperation: AggregateOperations.SUM,
    kanbanAggregateOperationFieldMetadataUniversalIdentifier: opportunity.amount.universalIdentifier,
    fields: columns(cards.map((card) => [ids.columns[card], CARD_FIELDS[card]])),
    groups: STAGES.map((fieldValue, position) => ({ universalIdentifier: ids.groups[position]!, fieldValue, position })),
    filters: [
      isOneOf({ universalIdentifier: ids.filter }, productType.config.universalIdentifier, [product]),
      ...(ids.mine ? [isMe({ universalIdentifier: ids.mine }, opportunity.owner.universalIdentifier)] : []),
    ],
  };
};
