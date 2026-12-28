import { definePageLayout, PageLayoutType, WidgetType } from 'twenty-sdk/define';
import { CASE_FIELDS, CASE_UNIVERSAL_IDENTIFIER } from '../objects/case.object';
import { WORK_ORDERS_ON_CASE_FIELD_UNIVERSAL_IDENTIFIER } from '../fields/work-order/case.field';
import { CASE_CARD_BLOCK_VIEW_UNIVERSAL_IDENTIFIER } from '../views/record-pages/case-card-block.view';
import { CASE_WORK_ORDERS_VIEW_UNIVERSAL_IDENTIFIER } from '../views/record-pages/case-work-orders.view';
import { CASE_CLOSE_VIEW_UNIVERSAL_IDENTIFIER } from '../views/record-pages/case-close.view';
import { CASE_DEADLINE_VIEW_UNIVERSAL_IDENTIFIER } from '../views/record-pages/case-deadline.view';
import { CASE_DETAILS_VIEW_UNIVERSAL_IDENTIFIER } from '../views/record-pages/case-details.view';
import { builtIn, fieldsWidget, relatedTable, shownWhen, VERTICAL_LIST } from './widgets';

// The customer matter an agent works: the deadline first, then what it is about (spec 6, CS-32,
// CS-34; design 3.3).
export default definePageLayout({
  universalIdentifier: 'e39f55da-d7a7-4fb6-afbf-8610a80d5e10',
  name: 'Case page',
  type: PageLayoutType.RECORD_PAGE,
  objectUniversalIdentifier: CASE_UNIVERSAL_IDENTIFIER,
  tabs: [
    {
      universalIdentifier: 'e36f2532-46b5-429d-bc6f-7926ded79182',
      title: 'Work',
      icon: 'IconLifebuoy',
      position: 0,
      layoutMode: VERTICAL_LIST,
      widgets: [
        // The CRM cannot block a card, so the page says when nobody has confirmed it (ADR 0019).
        { ...fieldsWidget('beb28925-6c82-4e0f-9f94-26a728eab937', 'Card not confirmed as blocked', CASE_CARD_BLOCK_VIEW_UNIVERSAL_IDENTIFIER), ...shownWhen('cardNotBlocked', [true]) },
        fieldsWidget('630b1021-9444-4914-b155-07a83452141c', 'Deadline', CASE_DEADLINE_VIEW_UNIVERSAL_IDENTIFIER),
        fieldsWidget('592a7df9-8974-4c1e-9336-662794fd5699', 'Case', CASE_DETAILS_VIEW_UNIVERSAL_IDENTIFIER),
        relatedTable('9c681493-00fd-4910-8391-9ced253ade17', 'Work orders', { field: WORK_ORDERS_ON_CASE_FIELD_UNIVERSAL_IDENTIFIER, view: CASE_WORK_ORDERS_VIEW_UNIVERSAL_IDENTIFIER }),
        {
          universalIdentifier: '5626eeb8-a840-468b-9681-f913f754c0ef',
          title: 'Description',
          type: WidgetType.FIELD,
          configuration: { configurationType: 'FIELD' as const, fieldMetadataId: CASE_FIELDS.description, fieldDisplayMode: 'EDITOR' as const },
        },
      ],
    },
    {
      universalIdentifier: 'c3a20e9a-696a-463d-9cdc-6f89e2e2c37d',
      title: 'Close',
      icon: 'IconCircleCheck',
      position: 1,
      layoutMode: VERTICAL_LIST,
      widgets: [
        fieldsWidget('c9a28744-6bbe-4719-bbca-1ebe404e5f69', 'Close', CASE_CLOSE_VIEW_UNIVERSAL_IDENTIFIER),
      ],
    },
    {
      universalIdentifier: 'c9e55a79-620f-4fa4-ac1a-f8eb75b9e80d',
      title: 'Activity',
      icon: 'IconTimelineEvent',
      position: 2,
      layoutMode: VERTICAL_LIST,
      widgets: [
        builtIn('0bc14d82-e8b0-44f6-aa86-ba9cf6413c2c', 'Timeline'),
        builtIn('01af6850-04fe-4f64-b680-4eb2865b4c54', 'Tasks'),
        builtIn('0e3523c8-b044-41da-b1c8-433f7b0060da', 'Notes'),
        builtIn('bcdf2c25-e029-438c-95b4-2d66e35685be', 'Files'),
      ],
    },
  ],
});
