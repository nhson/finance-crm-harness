import { defineField, FieldType, RelationType, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD } from 'twenty-sdk/define';
import { LEAD_IMPORT_UNIVERSAL_IDENTIFIER } from '../../objects/lead-import.object';
import { OPPORTUNITY_LEAD_IMPORT_FIELD_UNIVERSAL_IDENTIFIER, OPPORTUNITIES_ON_LEAD_IMPORT_FIELD_UNIVERSAL_IDENTIFIER } from '../opportunity/lead-import.field';

// The Leads an import created: the reverse side of Opportunity's leadImport.
export default defineField({
  universalIdentifier: OPPORTUNITIES_ON_LEAD_IMPORT_FIELD_UNIVERSAL_IDENTIFIER,
  objectUniversalIdentifier: LEAD_IMPORT_UNIVERSAL_IDENTIFIER,
  type: FieldType.RELATION,
  name: 'opportunities',
  label: 'Leads',
  icon: 'IconFileImport',
  relationTargetObjectMetadataUniversalIdentifier: STD.opportunity.universalIdentifier,
  relationTargetFieldMetadataUniversalIdentifier: OPPORTUNITY_LEAD_IMPORT_FIELD_UNIVERSAL_IDENTIFIER,
  universalSettings: { relationType: RelationType.ONE_TO_MANY },
});
