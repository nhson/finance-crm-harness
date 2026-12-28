// The source system is the truth for the records the ETL loads: a sent value that differs from
// the stored one is written; a value not sent (undefined) keeps what is stored.

/**
 * The sent values of these fields that differ from the stored ones. Empty means the record is in
 * step. Only the named fields are compared, whatever else the stored record carries.
 */
export function changedValues<T extends Record<string, unknown>>(
  fields: readonly (keyof T)[],
  stored: { [K in keyof T]-?: T[K] | null },
  sent: Partial<T>,
): Partial<T> {
  const patch: Partial<T> = {};
  for (const field of fields) {
    const value = sent[field];
    if (value !== undefined && value !== stored[field]) patch[field] = value;
  }
  return patch;
}
