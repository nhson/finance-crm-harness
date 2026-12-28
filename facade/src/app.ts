import { randomUUID, timingSafeEqual } from 'node:crypto';
import Fastify, { type FastifyReply } from 'fastify';
import { ApiError } from './errors.js';
import { mayCall, routeKey, unknownEntries, unlistedRoutes } from './permissions.js';
import { caseRoutes } from './routes/cases.js';
import { financialAccountRoutes } from './routes/financial-accounts.js';
import { leadRoutes } from './routes/leads.js';
import { peopleRoutes } from './routes/people.js';
import { createTwentyClient, type TwentyConfig } from './twenty/client.js';

export type AppOptions = {
  /** Calling systems by name, each with its own API key. */
  callers: Record<string, string>;
  twenty: TwentyConfig;
  /** Where JSON log lines go. Defaults to stdout. */
  logStream?: { write(line: string): void };
};

declare module 'fastify' {
  interface FastifyContextConfig {
    /** Routes that answer without an API key. */
    public?: boolean;
  }
  interface FastifyRequest {
    /** Name of the calling system, once authenticated. */
    caller?: string;
  }
}

// A caller's X-Request-Id is reused only if it is short and plain, so it can't forge log content.
const SAFE_REQUEST_ID = /^[A-Za-z0-9._-]{1,128}$/;

// Fastify's own errors for a request it cannot read (malformed JSON, unsupported content type,
// body too large) carry a 4xx statusCode.
const isClientError = (error: unknown) => {
  const status = (error as { statusCode?: unknown })?.statusCode;
  return typeof status === 'number' && status >= 400 && status < 500;
};

export async function buildApp(options: AppOptions) {
  const app = Fastify({
    logger: { level: 'info', ...(options.logStream ? { stream: options.logStream } : {}) },
    // We write our own single line per request (below), which never includes the URL: paths can
    // carry account numbers and customer IDs, and bodies carry phones and national IDs.
    disableRequestLogging: true,
    requestIdHeader: false,
    genReqId: (req) => {
      const given = req.headers['x-request-id'];
      return typeof given === 'string' && SAFE_REQUEST_ID.test(given) ? given : randomUUID();
    },
  });
  const twenty = createTwentyClient(options.twenty);
  const callers = Object.entries(options.callers).map(([name, key]) => ({ name, key: Buffer.from(key) }));
  // Compares against every key in constant time, so response timing reveals nothing about keys.
  const callerFor = (presented: string) => {
    const given = Buffer.from(presented);
    let match: string | undefined;
    for (const caller of callers) {
      if (given.length === caller.key.length && timingSafeEqual(given, caller.key)) match = caller.name;
    }
    return match;
  };
  const sendError = (reply: FastifyReply, error: ApiError) => reply.status(error.status).send(error.toBody());

  // Every protected route must be in the permission table (src/permissions.ts), and every entry
  // must be a route: checked when the app starts, so a route added without an entry never runs.
  const protectedRoutes: string[] = [];
  app.addHook('onRoute', (route) => {
    if (route.config?.public) return;
    for (const method of [route.method].flat()) if (method !== 'HEAD') protectedRoutes.push(routeKey(method, route.url));
  });

  app.addHook('onRequest', async (request, reply) => {
    reply.header('x-request-id', request.id);
    if (request.routeOptions.config.public) return;
    const header = request.headers.authorization ?? '';
    const key = header.startsWith('Bearer ') ? header.slice('Bearer '.length) : undefined;
    const caller = key ? callerFor(key) : undefined;
    if (!caller) {
      throw new ApiError('UNAUTHORIZED', 'A valid API key is required in the Authorization header');
    }
    request.caller = caller;
    // An unknown endpoint has no route: it answers 404, as for anyone.
    const route = request.routeOptions.url;
    if (route && !mayCall(caller, routeKey(request.method, route))) {
      throw new ApiError('FORBIDDEN', 'This API key may not call this endpoint');
    }
  });

  app.addHook('onResponse', async (request, reply) => {
    request.log.info(
      {
        caller: request.caller ?? null,
        method: request.method,
        route: request.routeOptions.url ?? null,
        statusCode: reply.statusCode,
        ms: Math.round(reply.elapsedTime),
      },
      'request',
    );
  });

  app.setErrorHandler((error, request, reply) => {
    const apiError =
      error instanceof ApiError
        ? error
        : isClientError(error)
          ? new ApiError('VALIDATION_FAILED', 'The request could not be read: send a JSON object with content-type application/json, at most 1 MB')
          : new ApiError('INTERNAL_ERROR', 'Unexpected error');
    if (apiError.code === 'INTERNAL_ERROR') {
      // Error type and stack frames only. The message (also the first line of `stack`) can quote
      // request data, so it is never logged.
      const frames = error instanceof Error ? (error.stack ?? '').split('\n').slice(1).join('\n') : undefined;
      request.log.error(
        { caller: request.caller ?? null, err: { type: error instanceof Error ? error.name : typeof error, frames } },
        'unhandled error',
      );
    }
    return sendError(reply, apiError);
  });

  app.setNotFoundHandler(async (_request, reply) => {
    return sendError(reply, new ApiError('NOT_FOUND', 'No such endpoint'));
  });

  app.get('/health', { config: { public: true } }, async () => {
    await twenty.ping();
    return { status: 'ok' };
  });

  leadRoutes(app, twenty);
  peopleRoutes(app, twenty);
  financialAccountRoutes(app, twenty);
  caseRoutes(app, twenty);

  const unlisted = unlistedRoutes(protectedRoutes);
  const unknown = unknownEntries(protectedRoutes);
  if (unlisted.length || unknown.length) {
    throw new Error(
      `src/permissions.ts is out of step with the routes: ${unlisted.length ? `no caller may call ${unlisted.join(', ')}` : ''}${unlisted.length && unknown.length ? '; ' : ''}${unknown.length ? `no such route ${unknown.join(', ')}` : ''}`,
    );
  }

  return app;
}
