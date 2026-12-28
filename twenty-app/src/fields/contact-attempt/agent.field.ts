import { defineField, FieldType, OnDeleteAction, RelationType, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD } from 'twenty-sdk/define';
import { CONTACT_ATTEMPT_UNIVERSAL_IDENTIFIER } from '../../objects/contact-attempt.object';

export const CONTACT_ATTEMPT_AGENT_FIELD_UNIVERSAL_IDENTIFIER = '37665d3b-99e2-467c-b80f-a0de8c114b39';
export const CONTACT_ATTEMPTS_ON_WORKSPACEMEMBER_FIELD_UNIVERSAL_IDENTIFIER = '266e61f1-76bd-4f10-bd7f-c4abc7d439ca';

// Who made the attempt: set to whoever recorded it, if left empty.
export default defineField({
  universalIdentifier: CONTACT_ATTEMPT_AGENT_FIELD_UNIVERSAL_IDENTIFIER,
  objectUniversalIdentifier: CONTACT_ATTEMPT_UNIVERSAL_IDENTIFIER,
  type: FieldType.RELATION,
  name: 'agent',
  label: 'Agent',
  icon: 'IconUserCircle',
  isNullable: true,
  relationTargetObjectMetadataUniversalIdentifier: STD.workspaceMember.universalIdentifier,
  relationTargetFieldMetadataUniversalIdentifier: CONTACT_ATTEMPTS_ON_WORKSPACEMEMBER_FIELD_UNIVERSAL_IDENTIFIER,
  universalSettings: { relationType: RelationType.MANY_TO_ONE, onDelete: OnDeleteAction.SET_NULL, joinColumnName: 'agentId' },
});
