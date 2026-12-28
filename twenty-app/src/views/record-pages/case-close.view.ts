import { defineView, ViewType } from 'twenty-sdk/define';
import closedInTimeField from '../../fields/case/closed-in-time.field';
import reopenedCountField from '../../fields/case/reopened-count.field';
import { CASE_FIELDS, CASE_UNIVERSAL_IDENTIFIER } from '../../objects/case.object';
import { columns } from '../view-filters';

export const CASE_CLOSE_VIEW_UNIVERSAL_IDENTIFIER = '1cbbe8f9-5c9e-4aac-97ab-4410d853b2f0';

// Case page, Close: how it was closed, set by the Change status button (CS-32, CS-38, design 3.3).
export default defineView({
  universalIdentifier: CASE_CLOSE_VIEW_UNIVERSAL_IDENTIFIER,
  name: 'Case: Close',
  objectUniversalIdentifier: CASE_UNIVERSAL_IDENTIFIER,
  type: ViewType.FIELDS_WIDGET,
  icon: 'IconCircleCheck',
  fields: columns([
    ['73182bdd-95c6-40bd-85b8-7779ba8e7af4', CASE_FIELDS.resolution],
    ['4023b6f3-5d7a-426f-b9ba-03e047f5899d', CASE_FIELDS.cause],
    ['36d7d416-935a-43e3-bbd8-a768e276fbcd', CASE_FIELDS.closedAt],
    ['3e101dbd-2585-409e-9fc3-2597b20f80c4', closedInTimeField.config.universalIdentifier],
    ['ef8e6e37-8180-4ed4-881f-59e57a5a2c96', reopenedCountField.config.universalIdentifier],
  ]),
});
