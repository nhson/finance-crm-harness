import { defineField, FieldType, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD } from 'twenty-sdk/define';
import { LEAD_SOURCE_OPTIONS, withIds } from '../../objects/options';

// Where the Lead came from. Placeholder values for the sales manager to confirm.
export default defineField({
  universalIdentifier: 'feac498d-5977-457e-8568-4627df40cb5f',
  objectUniversalIdentifier: STD.opportunity.universalIdentifier,
  name: 'source',
  label: 'Source',
  type: FieldType.SELECT,
  options: withIds(LEAD_SOURCE_OPTIONS, {
    WEB_FORM: 'd3d6e282-0c44-4391-b82e-98b1b2a7ccc4',
    HOTLINE: '943b1b86-5a96-4759-93f9-03e94532ca12',
    REFERRAL: 'c583fdf6-19dc-4003-bf31-fee0cf828438',
    PARTNER: 'b42c5141-53cc-4617-9ba4-410c1622083a',
    WALK_IN: '319ee0e7-8296-4e30-bf89-5d07480448d1',
  }),
});
