import { definePageLayout, PageLayoutType, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD } from 'twenty-sdk/define';
import { CASES_ON_PERSON_FIELD_UNIVERSAL_IDENTIFIER } from '../fields/case/person.field';
import { FINANCIAL_ACCOUNTS_ON_PERSON_FIELD_UNIVERSAL_IDENTIFIER } from '../fields/financial-account/holder.field';
import { PERSON_CASES_VIEW_UNIVERSAL_IDENTIFIER } from '../views/record-pages/person-cases.view';
import { PERSON_OPPORTUNITIES_VIEW_UNIVERSAL_IDENTIFIER } from '../views/record-pages/person-opportunities.view';
import { PERSON_IDENTITY_VIEW_UNIVERSAL_IDENTIFIER } from '../views/record-pages/person-identity.view';
import { PERSON_PRODUCTS_VIEW_UNIVERSAL_IDENTIFIER } from '../views/record-pages/person-products.view';
import { PERSON_REVIEW_VIEW_UNIVERSAL_IDENTIFIER } from '../views/record-pages/person-review.view';
import { builtIn, fieldsWidget, relatedTable, shownWhen, VERTICAL_LIST } from './widgets';

// The customer on one page (spec 6, CS-12 to 14; design 3.1). Twenty shows an App's page for an
// object in place of its own.
export default definePageLayout({
  universalIdentifier: '56d9a1ec-311b-4694-8ded-214906e6aacc',
  name: 'Person page',
  type: PageLayoutType.RECORD_PAGE,
  objectUniversalIdentifier: STD.person.universalIdentifier,
  tabs: [
    {
      universalIdentifier: '3a04af1e-6d61-4264-aeff-13832e8f2362',
      title: 'Overview',
      icon: 'IconId',
      position: 0,
      layoutMode: VERTICAL_LIST,
      widgets: [
        fieldsWidget('ef7f1b6b-5048-4389-b119-85d3e0167cba', 'Identity', PERSON_IDENTITY_VIEW_UNIVERSAL_IDENTIFIER),
        { ...fieldsWidget('799313c7-cd3b-48e7-a7fd-aef99c2eb021', 'Review', PERSON_REVIEW_VIEW_UNIVERSAL_IDENTIFIER), ...shownWhen('needsReview', [true]) },
      ],
    },
    {
      universalIdentifier: '7a8e7f97-f2c2-43b4-8562-e36157f82f88',
      title: 'Products',
      icon: 'IconBuildingBank',
      position: 1,
      layoutMode: VERTICAL_LIST,
      widgets: [
        relatedTable('cdba1300-6c79-4615-a9fd-6b6a06ae8a6f', 'Products', { field: FINANCIAL_ACCOUNTS_ON_PERSON_FIELD_UNIVERSAL_IDENTIFIER, view: PERSON_PRODUCTS_VIEW_UNIVERSAL_IDENTIFIER, editable: false }),
      ],
    },
    {
      universalIdentifier: '016abae3-b630-463e-b115-5ee6a9a187cb',
      title: 'Deals',
      icon: 'IconTargetArrow',
      position: 2,
      layoutMode: VERTICAL_LIST,
      widgets: [
        relatedTable('0a56a724-3a87-47b6-a05a-74eb620d4d13', 'Deals', { field: STD.person.fields.pointOfContactForOpportunities.universalIdentifier, view: PERSON_OPPORTUNITIES_VIEW_UNIVERSAL_IDENTIFIER }),
      ],
    },
    {
      universalIdentifier: '45841ee1-18d0-4b14-88ed-d14952340c52',
      title: 'Cases',
      icon: 'IconLifebuoy',
      position: 3,
      layoutMode: VERTICAL_LIST,
      widgets: [
        relatedTable('41b265fb-5a25-4721-84f7-a220088db15d', 'Cases', { field: CASES_ON_PERSON_FIELD_UNIVERSAL_IDENTIFIER, view: PERSON_CASES_VIEW_UNIVERSAL_IDENTIFIER }),
      ],
    },
    {
      universalIdentifier: 'c6855340-9c6a-46d6-bab3-618a5361f5d0',
      title: 'Activity',
      icon: 'IconTimelineEvent',
      position: 4,
      layoutMode: VERTICAL_LIST,
      widgets: [
        builtIn('f8678d10-f69c-4da6-8b99-9db5a219bbc2', 'Timeline'),
        builtIn('a5d4ef6d-89f8-446b-b527-212fb68e566e', 'Tasks'),
        builtIn('fd0e3b60-51dd-4060-978f-b7f17a7f5430', 'Notes'),
      ],
    },
  ],
});
