# No API gateway in front of the facade in the MVP

Outside systems reach the facade through Coolify's proxy (Traefik) only; no API gateway such as Kong sits in between. A gateway would add caller management, rate limits and traffic analytics, but not the facade's job: validation, Person matching, idempotency and upserts stay in the facade whatever is in front of it (ADR 0002). With three callers, one backend and a 2 GB VPS that Twenty already nearly fills, a gateway costs memory and another configuration to keep, for little the facade does not already do (per-caller keys, request IDs, one error shape).

## Considered Options

- **Kong in DB-less mode, in front of the facade.** Rejected for now: a few hundred MB more on a VPS at its limit, and its key-auth plugin reads a raw key from a named header, not the `Authorization: Bearer` form callers use, so the contract or the choice of auth plugin would change (to be confirmed in a spike if this is revisited).
- **Rate limits as Traefik middlewares** on the facade's domain. Not done in the MVP; the cheapest way to close the rate-limit gap when it matters.

## Consequences

- Caller keys stay in the facade (`FACADE_API_KEYS`); changing one is a redeploy.
- Revisit when any of these holds: many outside callers or partners who manage their own keys; OAuth2, JWT or mTLS for partners; more than one backend behind the API domain; quotas or analytics per caller. A gateway then goes in front of the facade, which keeps every business rule and the OpenAPI contract.
