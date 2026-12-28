// FACADE_API_KEYS="webform:<key>,etl:<key>": one key per calling system.
//
// "name:" with an empty key switches that caller off instead of stopping the facade: on the VPS a
// newly added caller's key can still be missing on the first deploy, and the other callers must
// keep working.
export function parseCallers(raw: string | undefined): { callers: Record<string, string>; withoutKey: string[] } {
  if (!raw?.trim()) throw new Error('FACADE_API_KEYS is not set');
  const callers: Record<string, string> = {};
  const withoutKey: string[] = [];
  for (const pair of raw.split(',')) {
    const [name, key, ...rest] = pair.trim().split(':');
    if (!name || key === undefined || rest.length > 0) throw new Error('FACADE_API_KEYS must look like "name:key,name:key"');
    if (callers[name] || withoutKey.includes(name)) throw new Error(`FACADE_API_KEYS: "${name}" is listed twice`);
    if (key === '') {
      withoutKey.push(name);
      continue;
    }
    if (key.length < 16) throw new Error(`FACADE_API_KEYS: the key for "${name}" is shorter than 16 characters`);
    callers[name] = key;
  }
  if (!Object.keys(callers).length) throw new Error('FACADE_API_KEYS has no caller with a key');
  return { callers, withoutKey };
}
