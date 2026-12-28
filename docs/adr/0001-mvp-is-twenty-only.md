# MVP is Twenty alone, with no customer contact

The MVP runs only Twenty (with its PostgreSQL and Redis) via Docker Compose, on generated data, used by real sales and service staff. Chatwoot, n8n, Dograh, the gateway, SSO and the built services from the full requirements are deferred, and the MVP sends nothing to customers, so the compliance check and template register (CM-01, CM-02) do not apply yet. Service means Cases as records in Twenty, not an inbox.
