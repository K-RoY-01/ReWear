/**
 * Password hashing.
 *
 * bcrypt with cost 12 is used because it is available without native build
 * tooling on every deployment target. `bcryptjs` is a pure-JS implementation of
 * the same algorithm, so the hashes are portable to native bcrypt later.
 *
 * (The brief allows Argon2 or bcrypt; see README → "Why bcrypt".)
 */
import bcrypt from 'bcryptjs';

const COST = 12;

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, COST);
}

export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  try {
    return await bcrypt.compare(plain, hash);
  } catch {
    return false;
  }
}

/**
 * Constant-ish time dummy comparison used when an email does not exist, so the
 * login endpoint does not leak account existence through response timing.
 */
const DUMMY_HASH = '$2a$12$C6UzMDM.H6dfI/f/IKcEe.5uJ0z8m1s3oQ9l5AVB/MjP1mNzJ0kQm';
export async function burnPasswordCheck(plain: string): Promise<void> {
  await bcrypt.compare(plain, DUMMY_HASH).catch(() => false);
}
