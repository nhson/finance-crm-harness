import { definePageLayout, PageLayoutType, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD } from 'twenty-sdk/define';
import { CHECKLIST_ITEMS_ON_OPPORTUNITY_FIELD_UNIVERSAL_IDENTIFIER } from '../fields/checklist-item/opportunity.field';
import { CONTACT_ATTEMPTS_ON_OPPORTUNITY_FIELD_UNIVERSAL_IDENTIFIER } from '../fields/contact-attempt/opportunity.field';
import { FINANCIAL_ACCOUNTS_ON_PERSON_FIELD_UNIVERSAL_IDENTIFIER } from '../fields/financial-account/holder.field';
import { CHECKLIST_STAGES } from '../views/opportunity-stages';
import { OPPORTUNITY_CHECKLIST_VIEW_UNIVERSAL_IDENTIFIER } from '../views/record-pages/opportunity-checklist.view';
import { OPPORTUNITY_CONTACT_ATTEMPTS_VIEW_UNIVERSAL_IDENTIFIER } from '../views/record-pages/opportunity-contact-attempts.view';
import { OPPORTUNITY_CUSTOMER_VIEW_UNIVERSAL_IDENTIFIER } from '../views/record-pages/opportunity-customer.view';
import { OPPORTUNITY_DETAILS_VIEW_UNIVERSAL_IDENTIFIER } from '../views/record-pages/opportunity-details.view';
import { OPPORTUNITY_NEXT_STEP_VIEW_UNIVERSAL_IDENTIFIER } from '../views/record-pages/opportunity-next-step.view';
import { OPPORTUNITY_PRODUCTS_VIEW_UNIVERSAL_IDENTIFIER } from '../views/record-pages/opportunity-products.view';
import { builtIn, fieldsWidget, relatedTable, shownWhen, VERTICAL_LIST } from './widgets';

// The Opportunity an officer works: what to do next, the calls made, the documents, and the customer's
// products beside them (spec 6, SA-48; design 3.2).
export default definePageLayout({
  universalIdentifier: '09396946-2cde-4798-a2e3-c295224b1811',
  name: 'Opportunity page',
  type: PageLayoutType.RECORD_PAGE,
  objectUniversalIdentifier: STD.opportunity.universalIdentifier,
  // Work takes the full width: pinned beside the other tabs, it is too narrow for a call's note.
  // Twenty reads this only when it creates the page; later it is the workspace's own setting.
  isFirstTabPinned: false,
  tabs: [
    {
      universalIdentifier: '4b2381f0-55c0-4b79-a793-068b534255bc',
      title: 'Work',
      icon: 'IconBriefcase',
      position: 0,
      layoutMode: VERTICAL_LIST,
      widgets: [
        fieldsWidget('0d3e6fa0-ccb5-4946-a02d-0f9372b30d60', 'Next step', OPPORTUNITY_NEXT_STEP_VIEW_UNIVERSAL_IDENTIFIER),
        relatedTable('0f3a691e-dc6f-46c2-86ac-ef8cd0c923f3', 'Contact attempts', { field: CONTACT_ATTEMPTS_ON_OPPORTUNITY_FIELD_UNIVERSAL_IDENTIFIER, view: OPPORTUNITY_CONTACT_ATTEMPTS_VIEW_UNIVERSAL_IDENTIFIER }),
        { ...relatedTable('8ca95aca-2357-40b1-93be-859e06599739', 'Checklist', { field: CHECKLIST_ITEMS_ON_OPPORTUNITY_FIELD_UNIVERSAL_IDENTIFIER, view: OPPORTUNITY_CHECKLIST_VIEW_UNIVERSAL_IDENTIFIER }), ...shownWhen('stage', CHECKLIST_STAGES) },
      ],
    },
    {
      universalIdentifier: 'ebebfc9c-3fa3-4754-b1af-71af2634bbf5',
      title: 'Deal',
      icon: 'IconFileText',
      position: 1,
      layoutMode: VERTICAL_LIST,
      widgets: [
        fieldsWidget('df6fa66d-d69b-4de2-82bb-705234271c98', 'Deal', OPPORTUNITY_DETAILS_VIEW_UNIVERSAL_IDENTIFIER),
        fieldsWidget('72fbcb3a-25aa-45a6-bca7-39293bf66fda', 'Customer', OPPORTUNITY_CUSTOMER_VIEW_UNIVERSAL_IDENTIFIER),
      ],
    },
    {
      universalIdentifier: '7bccca37-2c65-4ff0-afaf-a195058779c3',
      title: 'Products',
      icon: 'IconBuildingBank',
      position: 2,
      layoutMode: VERTICAL_LIST,
      widgets: [
        relatedTable('f1d987a4-8040-4ec5-a69a-797d7fedde49', 'Products', {
          field: STD.opportunity.fields.pointOfContact.universalIdentifier,
          through: FINANCIAL_ACCOUNTS_ON_PERSON_FIELD_UNIVERSAL_IDENTIFIER,
          view: OPPORTUNITY_PRODUCTS_VIEW_UNIVERSAL_IDENTIFIER,
          editable: false,
        }),
      ],
    },
    {
      universalIdentifier: '5ebfaaaa-7892-4b2c-9294-4f561f4fdb00',
      title: 'Activity',
      icon: 'IconTimelineEvent',
      position: 3,
      layoutMode: VERTICAL_LIST,
      widgets: [
        builtIn('da14f3db-f073-4015-8ca8-79a8deec7488', 'Timeline'),
        builtIn('2125b5cc-6ab7-457a-8034-2621a4b930c7', 'Tasks'),
        builtIn('825493a0-1888-4603-966e-c337b412dad5', 'Notes'),
        builtIn('66d34d98-1d1c-4821-b648-fa9da8f5f3a3', 'Files'),
      ],
    },
  ],
});
