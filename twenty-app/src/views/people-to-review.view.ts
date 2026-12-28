import { defineView, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD, ViewFilterOperand, ViewType } from 'twenty-sdk/define';
import needsReview from '../fields/person/needs-review.field';
import reviewNote from '../fields/person/review-note.field';

export const PEOPLE_TO_REVIEW_VIEW_UNIVERSAL_IDENTIFIER = 'b489bc61-8698-49e5-9988-a8266af6609b';

const person = STD.person.fields;

// People an ambiguous match created (ADR 0005), for a manager to merge or clear (spec 4.5).
export default defineView({
  universalIdentifier: PEOPLE_TO_REVIEW_VIEW_UNIVERSAL_IDENTIFIER,
  name: 'People to review',
  objectUniversalIdentifier: STD.person.universalIdentifier,
  type: ViewType.TABLE,
  icon: 'IconUserExclamation',
  fields: [
    { universalIdentifier: 'b41d5774-3839-4f04-b0ea-6977946139ee', fieldMetadataUniversalIdentifier: person.name.universalIdentifier, position: 0 },
    { universalIdentifier: 'aa37abc2-ced0-4986-9e36-6c1cb3f4bc01', fieldMetadataUniversalIdentifier: person.phones.universalIdentifier, position: 1 },
    { universalIdentifier: '6f8ec75f-a7a4-40fd-8ebf-4db1c68f6779', fieldMetadataUniversalIdentifier: reviewNote.config.universalIdentifier, position: 2 },
    { universalIdentifier: 'bc111deb-7299-412e-9cf8-0f9f8059c44f', fieldMetadataUniversalIdentifier: person.createdAt.universalIdentifier, position: 3 },
  ],
  filters: [
    {
      universalIdentifier: '3d45b4af-2486-4a99-a777-9bbb22d1eeb6',
      fieldMetadataUniversalIdentifier: needsReview.config.universalIdentifier,
      operand: ViewFilterOperand.IS,
      value: true,
    },
  ],
});
