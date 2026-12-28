import { defineView, ViewSortDirection, ViewType } from 'twenty-sdk/define';
import { WORK_ORDER_CASE_FIELD_UNIVERSAL_IDENTIFIER } from '../../fields/work-order/case.field';
import ownerField from '../../fields/work-order/owner.field';
import { WORK_ORDER_FIELDS, WORK_ORDER_UNIVERSAL_IDENTIFIER } from '../../objects/work-order.object';
import { columns, ofOpenRecord } from '../view-filters';

export const CASE_WORK_ORDERS_VIEW_UNIVERSAL_IDENTIFIER = '250a1d01-39b3-4c5a-8b12-ed32abff64f8';

// Case page, Work: the Case's Work orders, those still to finish first (Phase 1b spec 5.6).
export default defineView({
  universalIdentifier: CASE_WORK_ORDERS_VIEW_UNIVERSAL_IDENTIFIER,
  name: 'Case: Work orders',
  objectUniversalIdentifier: WORK_ORDER_UNIVERSAL_IDENTIFIER,
  type: ViewType.TABLE_WIDGET,
  icon: 'IconTool',
  fields: columns([
    ['5559a8c1-68ba-445b-85e2-3bcad85b100b', WORK_ORDER_FIELDS.name],
    ['7f417b07-70da-4155-8f28-336910207e78', WORK_ORDER_FIELDS.status],
    ['76ad99a0-677a-4812-a7fc-40444a72d6d1', WORK_ORDER_FIELDS.dueAt],
    ['038cd7e4-5ca7-40f5-8545-194f0ba19d89', WORK_ORDER_FIELDS.overdue],
    ['43e7ed8b-de70-435f-8263-e78a0ccc9d84', ownerField.config.universalIdentifier],
    ['33bc7913-6e2d-4b6d-9b6d-f13d2770ae73', WORK_ORDER_FIELDS.result],
  ]),
  filters: [ofOpenRecord('97dcb37d-1f80-431f-8ffb-20b5a0432bdc', WORK_ORDER_CASE_FIELD_UNIVERSAL_IDENTIFIER)],
  sorts: [
    { universalIdentifier: '93bc7e8b-73e4-4425-a050-fb77ba35fdc3', fieldMetadataUniversalIdentifier: WORK_ORDER_FIELDS.status, direction: ViewSortDirection.ASC },
    { universalIdentifier: '71233946-a40c-446c-ad10-f995ab0aa29f', fieldMetadataUniversalIdentifier: WORK_ORDER_FIELDS.dueAt, direction: ViewSortDirection.ASC },
  ],
});
