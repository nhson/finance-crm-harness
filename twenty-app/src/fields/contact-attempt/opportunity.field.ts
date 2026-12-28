import { defineField, FieldType, OnDeleteAction, RelationType, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD } from 'twenty-sdk/define';
import { CONTACT_ATTEMPT_UNIVERSAL_IDENTIFIER } from '../../objects/contact-attempt.object';

export const CONTACT_ATTEMPT_OPPORTUNITY_FIELD_UNIVERSAL_IDENTIFIER = 'c5e92280-9135-433b-b492-f316b0084f11';
export const CONTACT_ATTEMPTS_ON_OPPORTUNITY_FIELD_UNIVERSAL_IDENTIFIER = '3993a3ae-c0e2-44ae-8c23-0eafd3d2d331';

// The deal the attempt was about.
export default defineField({
  universalIdentifier: CONTACT_ATTEMPT_OPPORTUNITY_FIELD_UNIVERSAL_IDENTIFIER,
  objectUniversalIdentifier: CONTACT_ATTEMPT_UNIVERSAL_IDENTIFIER,
  type: FieldType.RELATION,
  name: 'opportunity',
  label: 'Opportunity',
  icon: 'IconTargetArrow',
  isNullable: true,
  relationTargetObjectMetadataUniversalIdentifier: STD.opportunity.universalIdentifier,
  relationTargetFieldMetadataUniversalIdentifier: CONTACT_ATTEMPTS_ON_OPPORTUNITY_FIELD_UNIVERSAL_IDENTIFIER,
  universalSettings: { relationType: RelationType.MANY_TO_ONE, onDelete: OnDeleteAction.CASCADE, joinColumnName: 'opportunityId' },
});
