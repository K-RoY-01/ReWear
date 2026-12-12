import { beforeEach, describe, expect, it } from 'vitest';
import { config } from '@/constants/config';
import { readSession, writeSession } from '@/services/session';
import type { AuthSession } from '@/types';

const KEY = config.demo.sessionKey;
const session: AuthSession = {
  userId: 'user-1',
  mode: 'demo',
  startedAt: new Date().toISOString(),
};

/**
 * Regression: the "Remember me" checkbox on the sign-in form was rendered and validated but never
 * read, so ticking or unticking it changed nothing. These tests pin the behaviour it now has:
 * a remembered session outlives the browser, an unremembered one does not.
 */
describe('remember me', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it('keeps a remembered session in localStorage', () => {
    writeSession(session, true);
    expect(localStorage.getItem(KEY)).toBeTruthy();
    expect(sessionStorage.getItem(KEY)).toBeNull();
    expect(readSession()?.userId).toBe('user-1');
  });

  it('keeps an unremembered session in sessionStorage only', () => {
    writeSession(session, false);
    expect(localStorage.getItem(KEY)).toBeNull();
    expect(sessionStorage.getItem(KEY)).toBeTruthy();
    expect(readSession()?.userId).toBe('user-1');
  });

  it('clears both stores on sign-out', () => {
    writeSession(session, false);
    writeSession(null);
    expect(localStorage.getItem(KEY)).toBeNull();
    expect(sessionStorage.getItem(KEY)).toBeNull();
    expect(readSession()).toBeNull();
  });

  it('downgrades an existing remembered session when the box is unticked', () => {
    writeSession(session, true);
    writeSession(session, false);
    expect(localStorage.getItem(KEY)).toBeNull();
    expect(sessionStorage.getItem(KEY)).toBeTruthy();
  });

  it('never leaves two records that disagree', () => {
    writeSession({ ...session, userId: 'user-a' }, false);
    writeSession({ ...session, userId: 'user-b' }, true);
    expect(sessionStorage.getItem(KEY)).toBeNull();
    expect(readSession()?.userId).toBe('user-b');
  });
});
