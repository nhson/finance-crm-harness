import { defineView, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD, ViewType } from 'twenty-sdk/define';
import dateOfBirthField from '../../fields/person/date-of-birth.field';
import externalIdField from '../../fields/person/external-id.field';
import nationalIdField from '../../fields/person/national-id.field';
import provinceField from '../../fields/person/province.field';
import { columns } from '../view-filters';

export const PERSON_IDENTITY_VIEW_UNIVERSAL_IDENTIFIER = '43829a89-368e-46a2-b37f-6047b5248a45';

// Person page, Overview: who the customer is (design 3.1).
export default defineView({
  universalIdentifier: PERSON_IDENTITY_VIEW_UNIVERSAL_IDENTIFIER,
  name: 'Person: Identity',
  objectUniversalIdentifier: STD.person.universalIdentifier,
  type: ViewType.FIELDS_WIDGET,
  icon: 'IconId',
  fields: columns([
    ['1d59aa10-515d-4410-a014-08e0e527c1c3', STD.person.fields.name.universalIdentifier],
    ['a4d3b8c9-0df9-422c-bea0-a5e54cf20e0f', STD.person.fields.phones.universalIdentifier],
    ['046135d9-d856-4242-ab4a-502a48ef5b8c', STD.person.fields.emails.universalIdentifier],
    ['ec976f3e-b9bf-48c1-b8cf-0ae694247631', dateOfBirthField.config.universalIdentifier],
    ['6726fe29-1f83-48a1-9138-c29bb63275a6', nationalIdField.config.universalIdentifier],
    ['0cc990a0-ff9b-45f1-a272-c55cfbf4ba59', provinceField.config.universalIdentifier],
    ['2a85fe0a-6b0f-4b0c-b1aa-0d9637e94a77', externalIdField.config.universalIdentifier],
  ]),
});
