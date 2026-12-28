// Which routes each calling system may use (issue #25). A key's caller name comes from
// FACADE_API_KEYS (`name:key`); a name with no entry here may call nothing, so adding a key never
// opens a route by accident. Routes are written as Fastify registers them: `METHOD /path/:param`.
export const CALLER_ROUTES: Readonly<Record<string, readonly string[]>> = {
  // Web forms raise Leads.
  webform: ['POST /v1/leads'],
  // The Daily Extract pipeline loads customers and their Financial Accounts.
  etl: ['PUT /v1/people/:externalId', 'PUT /v1/financial-accounts/:accountNo', 'POST /v1/financial-accounts::batch'],
  // The service desk's systems raise Cases.
  service: ['POST /v1/cases'],
  // The CRM's own App code, for Leads its staff enter, refer or import (ADR 0016).
  crm: ['POST /v1/leads'],
};

export const routeKey = (method: string, url: string) => `${method} ${url}`;

export const mayCall = (caller: string, route: string) => Object.hasOwn(CALLER_ROUTES, caller) && CALLER_ROUTES[caller]!.includes(route);

/** Protected routes no caller is given: each one is a route someone forgot to place in the table. */
export const unlistedRoutes = (routes: string[]) => routes.filter((route) => !Object.values(CALLER_ROUTES).some((list) => list.includes(route)));

/** Table entries that name no registered route: a typo, or a route since removed. */
export const unknownEntries = (routes: string[]) => [...new Set(Object.values(CALLER_ROUTES).flat())].filter((entry) => !routes.includes(entry));
