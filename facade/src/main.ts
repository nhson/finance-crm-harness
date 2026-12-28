import { buildApp } from './app.js';
import { parseCallers } from './callers.js';

const { callers, withoutKey } = parseCallers(process.env.FACADE_API_KEYS);
const port = Number(process.env.PORT ?? 8080);
const app = await buildApp({
  callers,
  twenty: {
    url: process.env.TWENTY_URL ?? 'http://localhost:3000',
    // Empty until `make apply` has created the Integration key; /health reports that.
    apiKey: process.env.TWENTY_API_KEY || undefined,
  },
});

for (const name of withoutKey) app.log.warn(`FACADE_API_KEYS has no key for "${name}": that caller is switched off`);

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => void app.close().then(() => process.exit(0)));
}

await app.listen({ host: '0.0.0.0', port });
