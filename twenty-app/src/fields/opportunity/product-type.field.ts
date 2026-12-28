import { defineField, FieldType, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD } from 'twenty-sdk/define';
import { PRODUCT_TYPE_OPTIONS, withIds } from '../../objects/options';

// Loan or Card.
export default defineField({
  universalIdentifier: 'a94e5dfe-0057-4103-994c-19eea937ce5a',
  objectUniversalIdentifier: STD.opportunity.universalIdentifier,
  name: 'productType',
  label: 'Product type',
  type: FieldType.SELECT,
  options: withIds(PRODUCT_TYPE_OPTIONS, {
    LOAN: 'bce89b86-2929-4a53-9809-10c2706552c5',
    CARD: 'de499bd1-726c-4e72-8798-d1657b127d31',
  }),
});
