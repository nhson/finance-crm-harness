import { defineView, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD, ViewType } from 'twenty-sdk/define';
import needsReviewField from '../../fields/person/needs-review.field';
import reviewNoteField from '../../fields/person/review-note.field';
import { columns } from '../view-filters';

export const PERSON_REVIEW_VIEW_UNIVERSAL_IDENTIFIER = '9c9bb116-d709-4200-ae51-2f1e7065e99e';

// Person page, Overview: whether an ambiguous match still needs a decision (ADR 0005, design 3.1).
export default defineView({
  universalIdentifier: PERSON_REVIEW_VIEW_UNIVERSAL_IDENTIFIER,
  name: 'Person: Review',
  objectUniversalIdentifier: STD.person.universalIdentifier,
  type: ViewType.FIELDS_WIDGET,
  icon: 'IconUserExclamation',
  fields: columns([
    ['8f6aef7a-96bb-4e16-81ce-16f5d34446a5', needsReviewField.config.universalIdentifier],
    ['6651ed64-6a31-4c88-9976-24c2a1c11977', reviewNoteField.config.universalIdentifier],
  ]),
});
