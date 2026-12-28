// Pure helpers for batch loads.

/** Positions whose key already appeared earlier in the list: only the first occurrence loads. */
export function repeatedKeys(keys: readonly (string | undefined)[]): Set<number> {
  const seen = new Set<string>();
  const repeated = new Set<number>();
  keys.forEach((key, index) => {
    if (key === undefined) return;
    if (seen.has(key)) repeated.add(index);
    else seen.add(key);
  });
  return repeated;
}
