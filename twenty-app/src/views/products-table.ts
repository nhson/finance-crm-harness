import { ViewSortDirection, ViewType } from 'twenty-sdk/define';
import { HOLDER_FIELD_UNIVERSAL_IDENTIFIER } from '../fields/financial-account/holder.field';
import { FINANCIAL_ACCOUNT_FIELDS, FINANCIAL_ACCOUNT_UNIVERSAL_IDENTIFIER } from '../objects/financial-account.object';
import { columns, ofOpenRecord } from './view-filters';

// A laptop screen shows eight columns, so "Last updated" comes before the two least used.
const PRODUCT_COLUMNS = [
  'accountNo', 'productType', 'productName', 'status', 'outstandingBalance', 'nextDueDate',
  'daysPastDue', 'lastSyncedAt', 'limitOrPrincipal', 'lastPaymentDate',
] as const;

type ProductsIds = { view: string; filter: string; columns: Record<(typeof PRODUCT_COLUMNS)[number], string>; sorts: { status: string; nextDueDate: string } };

/** A customer's loans and cards as a table inside a record page (design 3.1, 3.2). Each view file
 *  passes this to defineView itself: the App's build finds views by that call in the file. */
export const productsTable = (name: string, ids: ProductsIds) => ({
  universalIdentifier: ids.view,
  name,
  objectUniversalIdentifier: FINANCIAL_ACCOUNT_UNIVERSAL_IDENTIFIER,
  type: ViewType.TABLE_WIDGET,
  icon: 'IconBuildingBank',
  fields: columns(PRODUCT_COLUMNS.map((column) => [ids.columns[column], FINANCIAL_ACCOUNT_FIELDS[column]])),
  filters: [ofOpenRecord(ids.filter, HOLDER_FIELD_UNIVERSAL_IDENTIFIER)],
  sorts: [
    { universalIdentifier: ids.sorts.status, fieldMetadataUniversalIdentifier: FINANCIAL_ACCOUNT_FIELDS.status, direction: ViewSortDirection.ASC },
    { universalIdentifier: ids.sorts.nextDueDate, fieldMetadataUniversalIdentifier: FINANCIAL_ACCOUNT_FIELDS.nextDueDate, direction: ViewSortDirection.ASC },
  ],
});
