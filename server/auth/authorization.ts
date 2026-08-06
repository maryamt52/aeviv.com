import type { AuthedUser } from './middleware';

export function canAccessClientData(
  user: AuthedUser,
  clientId: string,
  coachOwnsClient: boolean,
) {
  if (user.role === 'admin') return true;
  if (user.role === 'client') return user.id === clientId;
  if (user.role === 'coach') return coachOwnsClient;
  return false;
}

export function canCoachManageClient(
  user: AuthedUser,
  clientId: string | null | undefined,
  coachOwnsClient: boolean,
) {
  if (!clientId) return user.role === 'coach' || user.role === 'admin';
  if (user.role === 'admin') return true;
  if (user.role !== 'coach') return false;
  return coachOwnsClient;
}
