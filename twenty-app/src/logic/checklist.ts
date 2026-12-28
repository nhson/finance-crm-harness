// Checklists (Phase 1a spec 5.6, SA-44): which Checklist template rows a deal gets when it reaches
// Application, and when its Checklist is complete. Pure; functions/checklist.ts reads and writes.

export type TemplateRow = { document: string; productType: string | null; productName: string | null; required: boolean; sequence: number };
export type NewItem = { document: string; required: boolean; sequence: number };

/** Product names and documents compare without regard to case or surrounding spaces. */
const normalise = (text: string) => text.trim().toLowerCase();

/**
 * The deal's items: every row for its product type that names no product, plus every row that names
 * its product. A document listed by two rows becomes one item, required if either row requires it,
 * at the earlier row's place.
 */
export function checklistFor(deal: { productType: string | null; productName: string | null }, templates: TemplateRow[]): NewItem[] {
  if (!deal.productType) return [];
  const items = new Map<string, NewItem>();
  const rows = templates
    .filter((t) => t.productType === deal.productType && t.document?.trim())
    .filter((t) => !t.productName?.trim() || (deal.productName && normalise(t.productName) === normalise(deal.productName)))
    .sort((a, b) => a.sequence - b.sequence);
  for (const row of rows) {
    const key = normalise(row.document);
    const seen = items.get(key);
    if (seen) seen.required ||= row.required;
    else items.set(key, { document: row.document.trim(), required: row.required, sequence: row.sequence });
  }
  return [...items.values()];
}

/** Complete: every required item is received (spec 4.3). A deal that needs no documents has nothing missing. */
export function isChecklistComplete(items: { required: boolean; received: boolean }[]): boolean {
  return items.every((i) => !i.required || i.received);
}
