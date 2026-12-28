// Building blocks for the saved views (spec 4.5). A filter value is stored the way Twenty's own
// screens store it, so the views behave the same as ones a user saves.
import { ViewFilterOperand } from 'twenty-sdk/define';

export const columns = (ids: [string, string][]) =>
  ids.map(([universalIdentifier, fieldMetadataUniversalIdentifier], position) => ({
    universalIdentifier,
    fieldMetadataUniversalIdentifier,
    position,
  }));

type Filter = { universalIdentifier: string; viewFilterGroupUniversalIdentifier?: string };

/** A select field holding one of these values. */
export const isOneOf = (filter: Filter, field: string, values: string[]) => ({
  ...filter,
  fieldMetadataUniversalIdentifier: field,
  operand: ViewFilterOperand.IS,
  value: JSON.stringify(values),
});

/** A select field holding none of these values. */
export const isNoneOf = (filter: Filter, field: string, values: string[]) => ({
  ...filter,
  fieldMetadataUniversalIdentifier: field,
  operand: ViewFilterOperand.IS_NOT,
  value: JSON.stringify(values),
});

/** A field with no value: an empty select, an unset relation, no amount. */
export const isEmpty = (filter: Filter, field: string, subFieldName?: string) => ({
  ...filter,
  fieldMetadataUniversalIdentifier: field,
  operand: ViewFilterOperand.IS_EMPTY,
  value: '',
  ...(subFieldName ? { subFieldName } : {}),
});

/** A workspace-member relation pointing at whoever is looking: "owner = me". */
export const isMe = (filter: Filter, field: string) => ({
  ...filter,
  fieldMetadataUniversalIdentifier: field,
  operand: ViewFilterOperand.IS,
  value: JSON.stringify({ isCurrentWorkspaceMemberSelected: true, selectedRecordIds: [] }),
});

/** A date and time that has passed. */
export const isInPast = (filter: Filter, field: string) => ({
  ...filter,
  fieldMetadataUniversalIdentifier: field,
  operand: ViewFilterOperand.IS_IN_PAST,
  value: '',
});

/** A boolean field that is true, stored as Twenty's own boolean filter stores it. */
export const isTrue = (filter: Filter, field: string) => ({
  ...filter,
  fieldMetadataUniversalIdentifier: field,
  operand: ViewFilterOperand.IS,
  value: 'true',
});

/** A boolean field that is false, stored as Twenty's own boolean filter stores it. */
export const isFalse = (filter: Filter, field: string) => ({
  ...filter,
  fieldMetadataUniversalIdentifier: field,
  operand: ViewFilterOperand.IS,
  value: 'false',
});

/** A table inside a record page lists only the open record's own rows. Twenty's page editor saves
 *  this filter with every such table; one defined here without it lists every record in the
 *  workspace, and leaves a row added in it unlinked. `field` points at the open record. In a
 *  table reached through another record, such as the products of an Opportunity's Person, Twenty
 *  takes that Person as the open record, so `field` points at them. */
export const ofOpenRecord = (universalIdentifier: string, field: string) => ({
  universalIdentifier,
  fieldMetadataUniversalIdentifier: field,
  operand: ViewFilterOperand.IS,
  value: JSON.stringify({ selectedRecordIds: [], isCurrentRecordSelected: true }),
});
