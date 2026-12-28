import { defineView } from 'twenty-sdk/define';
import { productsTable } from '../products-table';

export const PERSON_PRODUCTS_VIEW_UNIVERSAL_IDENTIFIER = '70e9b0e2-494c-4037-b8f5-b738cb9e910c';

// Person page, Products: the customer's loans and cards as of the last Daily Extract (CS-12, design 3.1).
export default defineView(
  productsTable('Person: Products', {
    view: PERSON_PRODUCTS_VIEW_UNIVERSAL_IDENTIFIER,
    filter: '9ffc503f-5381-4871-85a8-b37a4f459d35',
    columns: {
      accountNo: '8f3a67da-76b2-4b0e-a421-0e1b4239211a',
      productType: 'b14999da-5cdd-4dfb-8172-f80974b3e141',
      productName: '6dbc5ced-9b3e-4868-8699-2f4f9d07e698',
      status: 'd73b1b41-70cd-4865-914b-30a6b7d7e9cd',
      outstandingBalance: '12207b74-61f2-40ba-8823-925a2755740c',
      nextDueDate: '6829c0cd-e137-4e43-977a-c8423f50f8c0',
      daysPastDue: '27c83224-9208-4b4b-a99b-00ffc7005039',
      lastSyncedAt: '444a06ec-125f-44ff-a2a9-efa5ee5a3c42',
      limitOrPrincipal: 'eeb4896f-102c-4d09-8d2f-3403c06d2e8b',
      lastPaymentDate: '0d8c0d7e-fa49-4603-8954-dad09526d7ba',
    },
    sorts: { status: '73e44a25-6a06-4901-aefb-22c5834317eb', nextDueDate: '92720f80-8e39-4863-ba65-b1152701c378' },
  }),
);
