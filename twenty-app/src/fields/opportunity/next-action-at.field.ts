import { defineField, FieldType, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD } from 'twenty-sdk/define';

// When the officer should next act on the Opportunity (GLOSSARY: Next action at); the Call list's
// sort (spec 4.3, 5.3).
export default defineField({
  universalIdentifier: '9d107f8f-1e78-40ee-a4ba-17b8c1ba8b43',
  objectUniversalIdentifier: STD.opportunity.universalIdentifier,
  name: 'nextActionAt',
  label: 'Next action at',
  type: FieldType.DATE_TIME,
  icon: 'IconPhoneCall',
  isNullable: true,
});
