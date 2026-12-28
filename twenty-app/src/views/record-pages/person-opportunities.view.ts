import { defineView, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD, ViewSortDirection, ViewType } from 'twenty-sdk/define';
import nextActionAtField from '../../fields/opportunity/next-action-at.field';
import productTypeField from '../../fields/opportunity/product-type.field';
import { columns, ofOpenRecord } from '../view-filters';

export const PERSON_OPPORTUNITIES_VIEW_UNIVERSAL_IDENTIFIER = '9a48d068-4b5a-42c9-ac03-633a47838417';

// Person page, Deals: open stages first, since stages sort in pipeline order, then newest (design 3.1).
export default defineView({
  universalIdentifier: PERSON_OPPORTUNITIES_VIEW_UNIVERSAL_IDENTIFIER,
  name: 'Person: Deals',
  objectUniversalIdentifier: STD.opportunity.universalIdentifier,
  type: ViewType.TABLE_WIDGET,
  icon: 'IconTargetArrow',
  fields: columns([
    ['e64b8fc6-2bfd-4f0f-8084-dd897612e374', STD.opportunity.fields.name.universalIdentifier],
    ['6dd86c29-dbe1-4637-b534-0623f81e061c', STD.opportunity.fields.stage.universalIdentifier],
    ['3773f4f7-fdf0-4a14-a26f-53e956388cb7', productTypeField.config.universalIdentifier],
    ['1e19dd68-d822-4d2d-ac92-399923d9832c', STD.opportunity.fields.amount.universalIdentifier],
    ['076ca987-d91f-4e51-920b-803d491d6dd4', STD.opportunity.fields.owner.universalIdentifier],
    ['d11b284f-fd6a-4d79-bb92-917324249a46', nextActionAtField.config.universalIdentifier],
  ]),
  filters: [ofOpenRecord('80909e86-24f8-42ce-884b-892b51af68db', STD.opportunity.fields.pointOfContact.universalIdentifier)],
  sorts: [
    { universalIdentifier: '5e3f6168-7a2a-41cf-a9cd-64526a45c9a4', fieldMetadataUniversalIdentifier: STD.opportunity.fields.stage.universalIdentifier, direction: ViewSortDirection.ASC },
    { universalIdentifier: '95c425c1-f79c-4922-ac9e-ed9764257e5e', fieldMetadataUniversalIdentifier: STD.opportunity.fields.createdAt.universalIdentifier, direction: ViewSortDirection.DESC },
  ],
});
