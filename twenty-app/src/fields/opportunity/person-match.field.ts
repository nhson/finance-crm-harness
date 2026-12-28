import { defineField, FieldType, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD } from 'twenty-sdk/define';

// How the Lead's Person was found (spec 5.3): a new Person, an existing one, or an ambiguous match
// flagged for review. Set by the facade; it also lets a replayed request return the original answer.
export default defineField({
  universalIdentifier: '84d2bb8a-7535-442d-95ae-c5168d741a4b',
  objectUniversalIdentifier: STD.opportunity.universalIdentifier,
  name: 'personMatch',
  label: 'Person match',
  type: FieldType.SELECT,
  options: [
    { id: '68c37e7d-924b-4bc4-b2f2-a66f947249dc', value: 'NEW', label: 'Khách mới', position: 0, color: 'turquoise' },
    { id: 'ddd52170-d3c1-4d72-b253-880f5ca2e27a', value: 'EXISTING', label: 'Khách đã có', position: 1, color: 'lime' },
    { id: 'a254fab7-f136-4141-bda3-68d486db3f4f', value: 'AMBIGUOUS', label: 'Cần kiểm tra', position: 2, color: 'orange' },
  ],
});
