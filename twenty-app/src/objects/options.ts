// Select options shared by more than one object, so a value means the same everywhere. Colours
// follow docs/design/phase-1a-ui.md (section 2): kinds take kind colours, never state colours.
import provinceField from '../fields/person/province.field';
import { CASE_TYPE_LABELS, LEAD_SOURCE_LABELS, PRODUCT_TYPE_LABELS } from '../logic/labels';

// The kind colours of the design (section 2.2), and gray.
type KindColor = 'purple' | 'pink' | 'turquoise' | 'plum' | 'brown' | 'gold' | 'lime' | 'bronze' | 'gray';
type Option = { value: string; label: string; position: number; color: KindColor };
const options = (rows: [string, string, KindColor][]): Option[] =>
  rows.map(([value, label, color], position) => ({ value, label, position, color }));

/** The same options for a field that was created with option ids, which must not change. */
export const withIds = (shared: Option[], ids: Record<string, string>) => shared.map((option) => ({ id: ids[option.value]!, ...option }));

export const PRODUCT_TYPE_OPTIONS = options([
  ['LOAN', PRODUCT_TYPE_LABELS.LOAN, 'purple'],
  ['CARD', PRODUCT_TYPE_LABELS.CARD, 'pink'],
]);

export const LEAD_SOURCE_OPTIONS = options([
  ['WEB_FORM', LEAD_SOURCE_LABELS.WEB_FORM, 'turquoise'],
  ['HOTLINE', LEAD_SOURCE_LABELS.HOTLINE, 'lime'],
  ['REFERRAL', LEAD_SOURCE_LABELS.REFERRAL, 'gold'],
  ['PARTNER', LEAD_SOURCE_LABELS.PARTNER, 'brown'],
  ['WALK_IN', LEAD_SOURCE_LABELS.WALK_IN, 'bronze'],
]);

export const CASE_TYPE_OPTIONS = options([
  ['ENQUIRY', CASE_TYPE_LABELS.ENQUIRY, 'turquoise'],
  ['REQUEST', CASE_TYPE_LABELS.REQUEST, 'lime'],
  ['CARD_REQUEST', CASE_TYPE_LABELS.CARD_REQUEST, 'pink'],
  ['COMPLAINT', CASE_TYPE_LABELS.COMPLAINT, 'brown'],
  ['DISPUTE', CASE_TYPE_LABELS.DISPUTE, 'plum'],
  ['HARDSHIP', CASE_TYPE_LABELS.HARDSHIP, 'gold'],
]);

// The Person's provinces, for routing by province.
export const PROVINCE_OPTIONS: Option[] = provinceField.config.options!.map(({ value, label, position }) => ({
  value,
  label,
  position,
  color: 'gray',
}));
