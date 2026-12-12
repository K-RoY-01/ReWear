import { beforeEach, describe, expect, it, vi } from 'vitest';

// Demo mode: the profile write is exercised against the in-browser database, no server needed.
vi.mock('@/constants/config', async () => {
  const actual = await vi.importActual<typeof import('@/constants/config')>('@/constants/config');
  return { ...actual, config: { ...actual.config, isDemo: true, apiBaseUrl: '' } };
});

import { readDb } from '@/services/demo/db';
import { currentUserId, writeSession } from '@/services/session';
import { userService } from '@/services/user.service';
import { authService } from '@/services/auth.service';

/**
 * Regression: Settings showed an Email address field, the save reported "Profile saved", and the old
 * address came straight back. On the API the field was dropped before it reached the service —
 * `updateProfileSchema` had no `email` and zod strips unknown keys, so the request was accepted and
 * the change ignored. These tests pin the behaviour the screen promises:
 *
 *  - a new email is persisted;
 *  - it is normalised, because the column is unique and logins compare exact strings;
 *  - an address that belongs to someone else is refused with a reason, not silently ignored;
 *  - the email is what signs the account in, so the new one has to work at login.
 */
describe('changing the account email', () => {
  let me = '';

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    me = readDb((db) => db.users[0].id);
    writeSession({ userId: me, mode: 'demo', startedAt: new Date().toISOString() });
  });

  it('saves the new address instead of reverting it', async () => {
    const updated = await userService.updateProfile({ email: 'kanta.roy@rewear.app' });

    expect(updated.email).toBe('kanta.roy@rewear.app');
    expect(readDb((db) => db.users.find((user) => user.id === me)?.email)).toBe(
      'kanta.roy@rewear.app',
    );
  });

  it('normalises case and surrounding spaces', async () => {
    const updated = await userService.updateProfile({ email: '  Kanta.Roy@ReWear.App ' });
    expect(updated.email).toBe('kanta.roy@rewear.app');
  });

  it('refuses an address that already belongs to another account', async () => {
    const takenEmail = readDb((db) => db.users[1].email);

    await expect(userService.updateProfile({ email: takenEmail })).rejects.toThrow(
      /already belongs to another/i,
    );
    // Nothing changed.
    expect(readDb((db) => db.users.find((user) => user.id === me)?.email)).not.toBe(
      takenEmail.toLowerCase(),
    );
  });

  it('keeps the rest of the profile intact when the email changes', async () => {
    const updated = await userService.updateProfile({
      email: 'fresh@rewear.app',
      name: 'Kanta Roy',
      location: 'Dhaka, Bangladesh',
    });

    expect(updated).toMatchObject({
      email: 'fresh@rewear.app',
      name: 'Kanta Roy',
      location: 'Dhaka, Bangladesh',
    });
  });

  it('rejects something that is not an email address', async () => {
    await expect(userService.updateProfile({ email: 'not-an-email' })).rejects.toThrow(
      /valid email/i,
    );
  });

  it('signs the account in with the new address', async () => {
    await userService.updateProfile({ email: 'kanta.roy@rewear.app' });
    await authService.signOut();

    const { user } = await authService.signIn({
      email: 'kanta.roy@rewear.app',
      password: 'rewear123',
    });
    expect(user.id).toBe(me);
    expect(currentUserId()).toBe(me);
  });
});
