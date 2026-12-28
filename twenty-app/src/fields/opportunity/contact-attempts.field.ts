import { defineField, FieldType, RelationType, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD } from 'twenty-sdk/define';
import { CONTACT_ATTEMPT_UNIVERSAL_IDENTIFIER } from '../../objects/contact-attempt.object';
import { CONTACT_ATTEMPT_OPPORTUNITY_FIELD_UNIVERSAL_IDENTIFIER, CONTACT_ATTEMPTS_ON_OPPORTUNITY_FIELD_UNIVERSAL_IDENTIFIER } from '../contact-attempt/opportunity.field';

// An Opportunity's Contact attempts: the reverse side of Contact attempt's opportunity.
export default defineField({
  universalIdentifier: CONTACT_ATTEMPTS_ON_OPPORTUNITY_FIELD_UNIVERSAL_IDENTIFIER,
  objectUniversalIdentifier: STD.opportunity.universalIdentifier,
  type: FieldType.RELATION,
  name: 'contactAttempts',
  label: 'Contact attempts',
  icon: 'IconPhoneCall',
  relationTargetObjectMetadataUniversalIdentifier: CONTACT_ATTEMPT_UNIVERSAL_IDENTIFIER,
  relationTargetFieldMetadataUniversalIdentifier: CONTACT_ATTEMPT_OPPORTUNITY_FIELD_UNIVERSAL_IDENTIFIER,
  universalSettings: { relationType: RelationType.ONE_TO_MANY },
});
