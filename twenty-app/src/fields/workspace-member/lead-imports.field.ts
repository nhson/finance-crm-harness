import { defineField, FieldType, RelationType, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD } from 'twenty-sdk/define';
import { LEAD_IMPORT_UNIVERSAL_IDENTIFIER } from '../../objects/lead-import.object';
import { LEAD_IMPORT_IMPORTED_BY_FIELD_UNIVERSAL_IDENTIFIER, LEAD_IMPORTS_ON_WORKSPACE_MEMBER_FIELD_UNIVERSAL_IDENTIFIER } from '../lead-import/imported-by.field';

// The imports a member started: the reverse side of Lead import's importedBy.
export default defineField({
  universalIdentifier: LEAD_IMPORTS_ON_WORKSPACE_MEMBER_FIELD_UNIVERSAL_IDENTIFIER,
  objectUniversalIdentifier: STD.workspaceMember.universalIdentifier,
  type: FieldType.RELATION,
  name: 'leadImports',
  label: 'Lead imports',
  icon: 'IconUserUp',
  relationTargetObjectMetadataUniversalIdentifier: LEAD_IMPORT_UNIVERSAL_IDENTIFIER,
  relationTargetFieldMetadataUniversalIdentifier: LEAD_IMPORT_IMPORTED_BY_FIELD_UNIVERSAL_IDENTIFIER,
  universalSettings: { relationType: RelationType.ONE_TO_MANY },
});
