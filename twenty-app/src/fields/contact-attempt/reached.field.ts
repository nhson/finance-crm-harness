import { defineField, FieldType } from 'twenty-sdk/define';
import { CONTACT_ATTEMPT_UNIVERSAL_IDENTIFIER } from '../../objects/contact-attempt.object';

// Whether the officer spoke to the Person (GLOSSARY: Reached; Phase 1b spec 4.2, 5.8), set from the
// outcome when the App applies the attempt. Empty until then, so an attempt is never applied twice.
export const CONTACT_ATTEMPT_REACHED_FIELD_UNIVERSAL_IDENTIFIER = '3f38845f-0075-4b93-adc0-8ef9813bfd27';

export default defineField({
  universalIdentifier: CONTACT_ATTEMPT_REACHED_FIELD_UNIVERSAL_IDENTIFIER,
  objectUniversalIdentifier: CONTACT_ATTEMPT_UNIVERSAL_IDENTIFIER,
  name: 'reached',
  label: 'Reached',
  type: FieldType.BOOLEAN,
  icon: 'IconEar',
  isNullable: true,
});
