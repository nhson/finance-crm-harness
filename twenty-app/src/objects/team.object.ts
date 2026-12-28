import { defineObject, FieldType } from 'twenty-sdk/define';
import { pinned } from './option-ids';

// A Team (spec 4.1). Its lead and members are relations (fields/team/, fields/team-membership/).
export const TEAM_UNIVERSAL_IDENTIFIER = 'f256143f-1c4e-4dae-afdb-9a4d442c68d1';
export const TEAM_FIELDS = {
  name: 'ccfd69e4-45ad-4010-9e06-22f2dbdf35c8',
  kind: '76982186-fac0-4c98-b05a-cf1fb19aac65',
} as const;

export default defineObject({
  universalIdentifier: TEAM_UNIVERSAL_IDENTIFIER,
  nameSingular: 'team',
  namePlural: 'teams',
  labelSingular: 'Team',
  labelPlural: 'Teams',
  description: 'A sales, service or back-office team: who works which Leads, Cases or Work orders, and its lead.',
  icon: 'IconUsers',
  labelIdentifierFieldMetadataUniversalIdentifier: TEAM_FIELDS.name,
  fields: [
    { universalIdentifier: TEAM_FIELDS.name, name: 'name', label: 'Name', type: FieldType.TEXT, icon: 'IconAbc' },
    { universalIdentifier: TEAM_FIELDS.kind, name: 'kind', label: 'Kind', type: FieldType.SELECT, icon: 'IconCategory', options: pinned(TEAM_FIELDS.kind, [
      { value: 'SALES', label: 'Bán hàng', position: 0, color: 'purple' },
      { value: 'SERVICE', label: 'Chăm sóc khách hàng', position: 1, color: 'turquoise' },
      { value: 'BACK_OFFICE', label: 'Nghiệp vụ', position: 2, color: 'plum' },
      { value: 'CARD_OPERATIONS', label: 'Vận hành thẻ', position: 3, color: 'pink' },
    ]) },
  ],
});
