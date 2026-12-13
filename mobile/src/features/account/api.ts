import { api } from '../../lib/api/client';
import { auth } from '../../lib/api/auth';
export type Settings = {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  hasPassword: boolean;
  passwordEnabled: boolean;
  emailEnabled: boolean;
  providers: string[];
};
export type Profile = {
  locale: 'en' | 'am';
  timeZone: string;
  residence: string | null;
  education: string | null;
  citizenships: string[];
  targets: string[];
  fields: string[];
  tests: { code: string; score: number; takenOn: string | null }[];
  reminders: boolean;
};
export type DeviceSession = {
  id: string;
  current: boolean;
  createdAt: string;
  updatedAt: string;
  expiresAt: string;
  userAgent: string | null;
  ipAddress: string | null;
};
export async function authAction(action: Promise<{ error?: { message?: string } | null }>) {
  const result = await action;
  if (result.error) throw new Error(result.error.message);
}
export const accountApi = {
  saveName: (name: string) => authAction(auth.updateUser({ name })),
  changeEmail: (email: string) =>
    authAction(auth.changeEmail({ newEmail: email, callbackURL: 'escholar://profile' })),
  verify: (email: string) =>
    authAction(auth.sendVerificationEmail({ email, callbackURL: 'escholar://profile' })),
  password: (currentPassword: string, newPassword: string) =>
    authAction(auth.changePassword({ currentPassword, newPassword, revokeOtherSessions: true })),
  reset: (email: string) =>
    authAction(auth.requestPasswordReset({ email, redirectTo: 'escholar://reset-password' })),
  revoke: (id: string) => api('/account/sessions/' + encodeURIComponent(id), { method: 'DELETE' }),
};
