// The Twenty client against the real Twenty: what depends on Twenty's exact behaviour (spike S4).
import { describe, expect, inject, it } from 'vitest';
import { createTwentyClient, TwentyDuplicate } from '../../src/twenty/client.js';

describe('Twenty client', () => {
  it('recognises a taken unique value as TwentyDuplicate (fails if Twenty changes its error text)', async () => {
    const { url, adminKey } = inject('twenty');
    const twenty = createTwentyClient({ url, apiKey: adminKey });
    const nationalId = String(Math.floor(Math.random() * 1e12)).padStart(12, '0');
    await twenty.createPerson({ fullName: 'Một', phone: '+84911111111', nationalId });

    await expect(twenty.createPerson({ fullName: 'Hai', phone: '+84922222222', nationalId })).rejects.toBeInstanceOf(
      TwentyDuplicate,
    );
  });
});
