import { defineField, FieldType, OnDeleteAction, RelationType, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD } from 'twenty-sdk/define';

export const OPPORTUNITY_REFERRED_BY_FIELD_UNIVERSAL_IDENTIFIER = 'bbacb7a9-4d2e-43dd-8af1-4d5b8cb324bd';
export const REFERRED_OPPORTUNITIES_ON_WORKSPACE_MEMBER_FIELD_UNIVERSAL_IDENTIFIER = 'fee21f2f-7b2c-4d81-94c1-6547e341fdf2';

// Who referred the customer to sales (Phase 1b spec 5.4). Set through the facade; read-only for staff.
export default defineField({
  universalIdentifier: OPPORTUNITY_REFERRED_BY_FIELD_UNIVERSAL_IDENTIFIER,
  objectUniversalIdentifier: STD.opportunity.universalIdentifier,
  type: FieldType.RELATION,
  name: 'referredBy',
  label: 'Referred by',
  icon: 'IconUserShare',
  isNullable: true,
  relationTargetObjectMetadataUniversalIdentifier: STD.workspaceMember.universalIdentifier,
  relationTargetFieldMetadataUniversalIdentifier: REFERRED_OPPORTUNITIES_ON_WORKSPACE_MEMBER_FIELD_UNIVERSAL_IDENTIFIER,
  universalSettings: { relationType: RelationType.MANY_TO_ONE, onDelete: OnDeleteAction.SET_NULL, joinColumnName: 'referredById' },
});
