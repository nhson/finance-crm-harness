// Request checks shared by the routes and the batch loader.
import type { z } from 'zod';
import { ApiError } from '../errors.js';

/**
 * Checks a JSON object against a schema. A failure becomes 422 VALIDATION_FAILED naming the first
 * bad field (spec 5.1), handed back rather than thrown, so a batch can check each record.
 */
export function validateObject<T extends z.ZodType>(schema: T, body: unknown): { data: z.output<T> } | { error: ApiError } {
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    return { error: new ApiError('VALIDATION_FAILED', 'The body must be a JSON object') };
  }
  const result = schema.safeParse(body);
  if (result.success) return { data: result.data };

  const issue = result.error.issues[0]!;
  // A nested field is named by its path: person.phone.
  const at = (path: readonly PropertyKey[]) => path.map(String).join('.');
  if (issue.code === 'unrecognized_keys') {
    const field = at([...issue.path, issue.keys[0]!]);
    return { error: new ApiError('VALIDATION_FAILED', `${field} is not a known field`, field) };
  }
  const field = at(issue.path);
  const sent = issue.path.reduce<unknown>((node, key) => (node as Record<PropertyKey, unknown> | undefined)?.[key], body);
  if (sent === undefined) {
    return { error: new ApiError('VALIDATION_FAILED', `${field} is required`, field) };
  }
  // Custom checks (the phone, real dates) say what is wrong; never the value itself.
  const message = issue.code === 'custom' ? `${field} ${issue.message}` : `${field} is not valid`;
  return { error: new ApiError('VALIDATION_FAILED', message, field) };
}
