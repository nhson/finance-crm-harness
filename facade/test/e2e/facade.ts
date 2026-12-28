// A tiny HTTP client for e2e tests: calls the running facade as a given calling system.
import { inject } from 'vitest';

export type Caller = 'webform' | 'etl' | 'service' | 'none' | { key: string };

export async function call(
  caller: Caller,
  method: string,
  path: string,
  options: { body?: unknown; headers?: Record<string, string> } = {},
) {
  const key = caller === 'none' ? undefined : typeof caller === 'string' ? inject('callerKeys')[caller] : caller.key;
  const res = await fetch(`${inject('facadeUrl')}${path}`, {
    method,
    headers: {
      ...(key ? { authorization: `Bearer ${key}` } : {}),
      ...(options.body !== undefined ? { 'content-type': 'application/json' } : {}),
      ...options.headers,
    },
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  const text = await res.text();
  return { status: res.status, headers: res.headers, body: text ? JSON.parse(text) : undefined };
}

/** Reads a record straight from Twenty's REST API as the admin, to check what the facade wrote. */
export async function twentyRecord(object: string, id: string): Promise<Record<string, any>> {
  const { url, adminKey } = inject('twenty');
  const res = await fetch(`${url}/rest/${object}/${id}`, { headers: { authorization: `Bearer ${adminKey}` } });
  if (!res.ok) throw new Error(`GET /rest/${object}/${id}: HTTP ${res.status}`);
  const body = (await res.json()) as { data: Record<string, Record<string, any>> };
  return Object.values(body.data)[0]!;
}

/** Lists records straight from Twenty's REST API as the admin, with a Twenty REST filter. */
export async function twentyList(object: string, filter: string): Promise<Record<string, any>[]> {
  const { url, adminKey } = inject('twenty');
  const res = await fetch(`${url}/rest/${object}?filter=${encodeURIComponent(filter)}`, {
    headers: { authorization: `Bearer ${adminKey}` },
  });
  if (!res.ok) throw new Error(`GET /rest/${object}: HTTP ${res.status}`);
  const body = (await res.json()) as { data: Record<string, Record<string, any>[]> };
  return Object.values(body.data)[0]!;
}
