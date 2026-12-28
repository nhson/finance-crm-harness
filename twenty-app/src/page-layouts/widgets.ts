// Building blocks for the record pages (docs/design/phase-1a-ui.md section 3). Widgets show in the
// order they are listed; a tab is a vertical list, as on Twenty's own record pages.
import { PageLayoutTabLayoutMode, WidgetType } from 'twenty-sdk/define';

/** Shows a widget only while the open record's field holds one of these values. Twenty reads the
 *  rule as json-logic, with the open record as the first selected one. */
export const shownWhen = (fieldName: string, values: (string | boolean)[]) => ({
  conditionalDisplay: { in: [{ var: `selectedRecords.0.${fieldName}` }, values] },
});

export const VERTICAL_LIST = PageLayoutTabLayoutMode.VERTICAL_LIST;

/** Fields of the record itself, those the view lists. */
export const fieldsWidget = (universalIdentifier: string, title: string, viewUniversalIdentifier: string) => ({
  universalIdentifier,
  title,
  type: WidgetType.FIELDS,
  configuration: { configurationType: 'FIELDS' as const, viewUniversalIdentifier, newFieldDefaultVisibility: false },
});

/**
 * The records behind a relation field, as a table. With `through`, the field points at one record
 * and the table shows that record's own relation: an Opportunity's Person's Financial Accounts.
 */
export const relatedTable = (
  universalIdentifier: string,
  title: string,
  { field, through, view, editable = true }: { field: string; through?: string; view: string; editable?: boolean },
) => ({
  universalIdentifier,
  title,
  type: WidgetType.FIELD,
  configuration: {
    configurationType: 'FIELD' as const,
    // Both take the field's universal identifier (spike S12).
    fieldMetadataId: field,
    ...(through ? { nestedRelationFieldMetadataId: through } : {}),
    fieldDisplayMode: 'TABLE' as const,
    viewId: view,
    isUIEditable: editable,
  },
});

/** One of Twenty's own widgets: the record's history, Tasks, Notes or Files. */
export const builtIn = (universalIdentifier: string, title: 'Timeline' | 'Tasks' | 'Notes' | 'Files') => {
  const type = title.toUpperCase() as 'TIMELINE' | 'TASKS' | 'NOTES' | 'FILES';
  // A tab takes one full-height widget at most, and these are by default.
  return { universalIdentifier, title, type: WidgetType[type], heightBehavior: 'FIT_CONTENT' as const, configuration: { configurationType: type } };
};
