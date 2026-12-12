import { z } from 'zod';

const password = z
  .string()
  .min(8, 'Use at least 8 characters.')
  .max(200, 'That password is too long.')
  .regex(/[a-zA-Z]/, 'Include at least one letter.')
  .regex(/[0-9]/, 'Include at least one number.');

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Enter your full name.').max(120),
  email: z.string().trim().email('Enter a valid email address.').max(200),
  password,
  location: z.string().trim().max(120).optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.'),
  password: z.string().min(1, 'Enter your password.'),
  /**
   * "Remember me". True keeps the session for SESSION_REMEMBER_DAYS; false makes it a browser
   * session that ends when the browser closes. Optional so existing clients keep working.
   */
  remember: z.boolean().optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Enter your current password.'),
  newPassword: password,
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.'),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(10, 'That reset link is not valid.'),
  password,
});
