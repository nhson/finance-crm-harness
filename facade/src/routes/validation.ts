// Turns invalid requests into 422 VALIDATION_FAILED naming the first bad field (spec 5.1).
import type { FastifyRequest } from 'fastify';
import type { z } from 'zod';
import { validateObject } from '../domain/validate.js';
import { ApiError } from '../errors.js';

export function parseBody<T extends z.ZodType>(schema: T, body: unknown): z.output<T> {
  const result = validateObject(schema, body);
  if ('error' in result) throw result.error;
  return result.data;
}

export function requireIdempotencyKey(request: FastifyRequest): string {
  const key = request.headers['idempotency-key'];
  if (typeof key !== 'string' || key.length < 8 || key.length > 100) {
    throw new ApiError(
      'VALIDATION_FAILED',
      'The Idempotency-Key header is required, 8 to 100 characters',
      'Idempotency-Key',
    );
  }
  return key;
}
