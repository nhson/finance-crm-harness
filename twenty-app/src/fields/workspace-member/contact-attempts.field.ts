import { defineField, FieldType, RelationType, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD } from 'twenty-sdk/define';
import { CONTACT_ATTEMPT_UNIVERSAL_IDENTIFIER } from '../../objects/contact-attempt.object';
import { CONTACT_ATTEMPT_AGENT_FIELD_UNIVERSAL_IDENTIFIER, CONTACT_ATTEMPTS_ON_WORKSPACEMEMBER_FIELD_UNIVERSAL_IDENTIFIER } from '../contact-attempt/agent.field';

// The Contact attempts a member recorded: the reverse side of Contact attempt's agent.
export default defineField({
  universalIdentifier: CONTACT_ATTEMPTS_ON_WORKSPACEMEMBER_FIELD_UNIVERSAL_IDENTIFIER,
  objectUniversalIdentifier: STD.workspaceMember.universalIdentifier,
  type: FieldType.RELATION,
  name: 'contactAttempts',
  label: 'Contact attempts',
  icon: 'IconPhoneCall',
  relationTargetObjectMetadataUniversalIdentifier: CONTACT_ATTEMPT_UNIVERSAL_IDENTIFIER,
  relationTargetFieldMetadataUniversalIdentifier: CONTACT_ATTEMPT_AGENT_FIELD_UNIVERSAL_IDENTIFIER,
  universalSettings: { relationType: RelationType.ONE_TO_MANY },
});
