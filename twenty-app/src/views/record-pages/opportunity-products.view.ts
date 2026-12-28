import { defineView } from 'twenty-sdk/define';
import { productsTable } from '../products-table';

export const OPPORTUNITY_PRODUCTS_VIEW_UNIVERSAL_IDENTIFIER = 'ff62e2c3-fd94-43fd-9bb4-b7d46eeee594';

// Opportunity page, Products: the Person's loans and cards, as on the Person page (SA-48, design 3.2).
export default defineView(
  productsTable('Opportunity: Products', {
    view: OPPORTUNITY_PRODUCTS_VIEW_UNIVERSAL_IDENTIFIER,
    filter: '0240e50f-92e6-4ff2-af8f-246bf8b9cfb8',
    columns: {
      accountNo: 'c3f0ba41-e3d7-4f60-950d-cd2214a36969',
      productType: '7b703772-cafd-4c2f-bf59-4b7b8f75a859',
      productName: 'd84c97b2-716d-43b5-a186-6a72883b5c04',
      status: 'b4cedd3e-874f-4c37-b205-a611edc1ac6f',
      outstandingBalance: '2e7eb630-2566-4da9-bed7-ef4ddf693e1e',
      nextDueDate: '8af9b3e4-91b5-4bcf-a81f-ce837d73276b',
      daysPastDue: 'e6d92b44-1f73-4a26-b53f-691e96248a2d',
      lastSyncedAt: '59fa7672-d773-4136-9341-742af8633ddf',
      limitOrPrincipal: 'bafb489e-dcae-4189-8a9f-b113a1109189',
      lastPaymentDate: '882af000-4632-4a17-98df-8dc4e44ed76f',
    },
    sorts: { status: '3d515dfa-b822-4d81-927f-c5a38967a2ee', nextDueDate: '2abadcbd-a6da-4d6e-8ae2-f10f4b32b0c1' },
  }),
);
