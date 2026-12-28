import { defineView, ViewSortDirection, ViewType } from 'twenty-sdk/define';
import caseField from '../fields/work-order/case.field';
import ownerField from '../fields/work-order/owner.field';
import teamField from '../fields/work-order/team.field';
import { WORK_ORDER_FIELDS, WORK_ORDER_UNIVERSAL_IDENTIFIER } from '../objects/work-order.object';
import { columns, isOneOf } from './view-filters';

export const WORK_ORDERS_VIEW_UNIVERSAL_IDENTIFIER = '5d3a7a58-3a82-49f0-ae1a-9b980d443b8a';

// Work orders still to finish, soonest deadline first: the queue of the Back office and Card
// operations Teams (Phase 1b spec 5.6).
export default defineView({
  universalIdentifier: WORK_ORDERS_VIEW_UNIVERSAL_IDENTIFIER,
  name: 'Work orders',
  objectUniversalIdentifier: WORK_ORDER_UNIVERSAL_IDENTIFIER,
  type: ViewType.TABLE,
  icon: 'IconTool',
  fields: columns([
    ['71b2204e-f68d-4e77-8ec5-1a7c7bb03ad0', WORK_ORDER_FIELDS.name],
    ['b1ecc562-d099-46c4-9eaf-9606b0d7a90c', WORK_ORDER_FIELDS.urgent],
    ['1ac5fc72-da4e-4eaa-b086-4a2fc14245de', WORK_ORDER_FIELDS.dueAt],
    ['3b0410e2-94c1-4089-ba8d-ea8a79256e15', WORK_ORDER_FIELDS.overdue],
    ['f4af37c9-48ac-4f5f-a9ae-63ca5de76fd1', WORK_ORDER_FIELDS.status],
    ['f02a4290-c787-4bb4-95b1-8383db996bab', ownerField.config.universalIdentifier],
    ['139b83a2-7031-4bcd-9aa7-2c7c07a5df57', teamField.config.universalIdentifier],
    ['9f335507-8758-445a-b57e-b8997b9e290d', caseField.config.universalIdentifier],
  ]),
  filters: [isOneOf({ universalIdentifier: 'a6be3ae1-943c-47e3-9a23-201ef977efd4' }, WORK_ORDER_FIELDS.status, ['OPEN', 'IN_PROGRESS'])],
  sorts: [{ universalIdentifier: '1a16d499-88d1-4759-a23f-1aea3220b748', fieldMetadataUniversalIdentifier: WORK_ORDER_FIELDS.dueAt, direction: ViewSortDirection.ASC }],
});
