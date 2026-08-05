import { z } from 'zod';

// The app is invite-only for both roles — there is no open public signup
// and no client-chosen role. inviteToken resolves to the email and role a
// coach (or, for a new coach, the COACH_INVITE_CODE bootstrap) already
// committed to when the invitation was created; see
// server/routes/invitations.ts. "admin" is never grantable through
// signup at all.
export const signupSchema = z.object({
  inviteToken: z.string().min(1, { error: 'A valid invitation link is required to create an account.' }),
  password: z
    .string()
    .min(10, 'Password must be at least 10 characters.')
    .max(256),
  fullName: z
    .string()
    .trim()
    .max(255)
    .refine(
      (value) => {
        const parts = value.split(/\s+/).filter(Boolean);
        return parts.length >= 2 && parts.every((part) => part.length >= 2);
      },
      { error: 'Enter your first and last name (at least 2 letters each).' },
    ),
  termsAccepted: z.literal(true, { error: 'You must accept the Terms of Service.' }),
  privacyConsent: z.literal(true, { error: 'You must accept the Privacy Policy.' }),
});
export type SignupInput = z.infer<typeof signupSchema>;

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(255),
  password: z.string().min(1).max(256),
});
export type LoginInput = z.infer<typeof loginSchema>;
