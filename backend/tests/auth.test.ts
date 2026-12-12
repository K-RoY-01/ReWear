import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createUser, getApp, prisma, resetDatabase } from './helpers';

describe('authentication', () => {
  beforeAll(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('registers a user, hashes the password and never returns the hash', async () => {
    const response = await request(getApp())
      .post('/api/auth/register')
      .send({ name: 'Ayesha Test', email: 'register@rewear.test', password: 'rewear123' })
      .expect(201);

    expect(response.body.success).toBe(true);
    expect(response.body.data.user.email).toBe('register@rewear.test');
    expect(response.body.data.user).not.toHaveProperty('passwordHash');
    expect(JSON.stringify(response.body)).not.toContain('$2a$');

    const stored = await prisma.user.findUniqueOrThrow({
      where: { email: 'register@rewear.test' },
    });
    expect(stored.passwordHash).not.toBe('rewear123');
    expect(stored.passwordHash.startsWith('$2')).toBe(true);
  });

  it('rejects a duplicate email with 409', async () => {
    await request(getApp())
      .post('/api/auth/register')
      .send({ name: 'One', email: 'dupe@rewear.test', password: 'rewear123' })
      .expect(201);

    const response = await request(getApp())
      .post('/api/auth/register')
      .send({ name: 'Two', email: 'dupe@rewear.test', password: 'rewear123' })
      .expect(409);

    expect(response.body.code).toBe('CONFLICT');
  });

  it('validates registration input', async () => {
    const response = await request(getApp())
      .post('/api/auth/register')
      .send({ name: 'X', email: 'not-an-email', password: 'short' })
      .expect(400);

    expect(response.body.code).toBe('VALIDATION_ERROR');
    expect(Array.isArray(response.body.details)).toBe(true);
    const fields = response.body.details.map((d: { field: string }) => d.field);
    expect(fields).toContain('email');
    expect(fields).toContain('password');
  });

  it('logs in with correct credentials and rejects a wrong password', async () => {
    const user = await createUser();

    const ok = await request(getApp())
      .post('/api/auth/login')
      .send({ email: user.email, password: user.password })
      .expect(200);
    expect(ok.body.data.user.id).toBe(user.id);

    await request(getApp())
      .post('/api/auth/login')
      .send({ email: user.email, password: 'wrong-password' })
      .expect(401);
  });

  it('does not reveal whether an email exists', async () => {
    const unknown = await request(getApp())
      .post('/api/auth/login')
      .send({ email: 'nobody@rewear.test', password: 'rewear123' })
      .expect(401);

    const user = await createUser();
    const wrong = await request(getApp())
      .post('/api/auth/login')
      .send({ email: user.email, password: 'nope1234' })
      .expect(401);

    expect(unknown.body.message).toBe(wrong.body.message);
  });

  it('returns the current user for a valid token and 401 for a bad one', async () => {
    const user = await createUser({ name: 'Session Holder' });

    const me = await user.auth(request(getApp()).get('/api/auth/me')).expect(200);
    expect(me.body.data.name).toBe('Session Holder');

    await request(getApp()).get('/api/auth/me').expect(401);
    await request(getApp())
      .get('/api/auth/me')
      .set('Authorization', 'Bearer not-a-real-token')
      .expect(401);
  });

  it('revokes the session on logout', async () => {
    const user = await createUser();
    await user.auth(request(getApp()).post('/api/auth/logout')).expect(200);
    await user.auth(request(getApp()).get('/api/auth/me')).expect(401);
  });

  it('changes the password and invalidates other sessions', async () => {
    const user = await createUser();

    // A second session, e.g. another device.
    const otherSession = await request(getApp())
      .post('/api/auth/login')
      .send({ email: user.email, password: user.password })
      .expect(200);
    const otherToken = otherSession.body.data.token as string;

    await user
      .auth(request(getApp()).post('/api/auth/change-password'))
      .send({ currentPassword: user.password, newPassword: 'newpass123' })
      .expect(200);

    // Old password no longer works, new one does.
    await request(getApp())
      .post('/api/auth/login')
      .send({ email: user.email, password: user.password })
      .expect(401);
    await request(getApp())
      .post('/api/auth/login')
      .send({ email: user.email, password: 'newpass123' })
      .expect(200);

    // The other device was signed out.
    await request(getApp())
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${otherToken}`)
      .expect(401);
  });

  it('refuses a password change with the wrong current password', async () => {
    const user = await createUser();
    const response = await user
      .auth(request(getApp()).post('/api/auth/change-password'))
      .send({ currentPassword: 'wrong-one', newPassword: 'newpass123' })
      .expect(400);
    expect(response.body.message).toMatch(/current password/i);
  });
});
