import { defineField, FieldType, RelationType, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD } from 'twenty-sdk/define';
import { OPPORTUNITY_REFERRED_BY_FIELD_UNIVERSAL_IDENTIFIER, REFERRED_OPPORTUNITIES_ON_WORKSPACE_MEMBER_FIELD_UNIVERSAL_IDENTIFIER } from '../opportunity/referred-by.field';

// The Leads a member referred to sales: the reverse side of Opportunity's referredBy.
export default defineField({
  universalIdentifier: REFERRED_OPPORTUNITIES_ON_WORKSPACE_MEMBER_FIELD_UNIVERSAL_IDENTIFIER,
  objectUniversalIdentifier: STD.workspaceMember.universalIdentifier,
  type: FieldType.RELATION,
  name: 'referredOpportunities',
  label: 'Referred leads',
  icon: 'IconUserShare',
  relationTargetObjectMetadataUniversalIdentifier: STD.opportunity.universalIdentifier,
  relationTargetFieldMetadataUniversalIdentifier: OPPORTUNITY_REFERRED_BY_FIELD_UNIVERSAL_IDENTIFIER,
  universalSettings: { relationType: RelationType.ONE_TO_MANY },
});
