import { defineField, FieldType, OnDeleteAction, RelationType, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD } from 'twenty-sdk/define';
import { LEAD_IMPORT_UNIVERSAL_IDENTIFIER } from '../../objects/lead-import.object';

export const LEAD_IMPORT_IMPORTED_BY_FIELD_UNIVERSAL_IDENTIFIER = '9400edba-9a9e-4e28-a742-7a40bfe64ea6';
export const LEAD_IMPORTS_ON_WORKSPACE_MEMBER_FIELD_UNIVERSAL_IDENTIFIER = '5d71c104-90c3-48a6-882b-d75930707206';

// The manager who started the import.
export default defineField({
  universalIdentifier: LEAD_IMPORT_IMPORTED_BY_FIELD_UNIVERSAL_IDENTIFIER,
  objectUniversalIdentifier: LEAD_IMPORT_UNIVERSAL_IDENTIFIER,
  type: FieldType.RELATION,
  name: 'importedBy',
  label: 'Imported by',
  icon: 'IconUserUp',
  isNullable: true,
  relationTargetObjectMetadataUniversalIdentifier: STD.workspaceMember.universalIdentifier,
  relationTargetFieldMetadataUniversalIdentifier: LEAD_IMPORTS_ON_WORKSPACE_MEMBER_FIELD_UNIVERSAL_IDENTIFIER,
  universalSettings: { relationType: RelationType.MANY_TO_ONE, onDelete: OnDeleteAction.SET_NULL, joinColumnName: 'importedById' },
});
