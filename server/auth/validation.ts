import { z } from 'zod';

// Signup is restricted to self-serve roles. "admin" is never assignable
// through a public endpoint — admins are provisioned out-of-band.
export const signupSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(255),
  password: z
    .string()
    .min(10, 'Password must be at least 10 characters.')
    .max(256),
  fullName: z.string().trim().min(1).max(255),
  role: z.enum(['client', 'coach']),
  invitationToken: z.string().trim().min(20).max(256).optional(),
  termsAccepted: z.literal(true, { error: 'You must accept the Terms of Service.' }),
  privacyConsent: z.literal(true, { error: 'You must accept the Privacy Policy.' }),
});
export type SignupInput = z.infer<typeof signupSchema>;

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(255),
  password: z.string().min(1).max(256),
});
export type LoginInput = z.infer<typeof loginSchema>;
