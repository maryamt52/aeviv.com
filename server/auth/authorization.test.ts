import { describe, expect, it } from 'vitest';
import { canAccessClientData, canCoachManageClient } from './authorization';
import type { AuthedUser } from './middleware';

const clientA: AuthedUser = { id: 'client-a', email: 'a@example.com', fullName: 'Client A', role: 'client' };
const clientB: AuthedUser = { id: 'client-b', email: 'b@example.com', fullName: 'Client B', role: 'client' };
const coach: AuthedUser = { id: 'coach-a', email: 'coach@example.com', fullName: 'Coach A', role: 'coach' };
const admin: AuthedUser = { id: 'admin-a', email: 'admin@example.com', fullName: 'Admin A', role: 'admin' };

describe('client data authorization', () => {
  it('allows a client to access their own data', () => {
    expect(canAccessClientData(clientA, clientA.id, false)).toBe(true);
  });

  it('denies a client access to another client data', () => {
    expect(canAccessClientData(clientA, clientB.id, true)).toBe(false);
  });

  it('allows coaches to access attached clients only', () => {
    expect(canAccessClientData(coach, clientA.id, true)).toBe(true);
    expect(canAccessClientData(coach, clientA.id, false)).toBe(false);
  });

  it('allows admins to access client data', () => {
    expect(canAccessClientData(admin, clientA.id, false)).toBe(true);
  });
});

describe('coach client management authorization', () => {
  it('denies clients from managing another client record', () => {
    expect(canCoachManageClient(clientA, clientB.id, true)).toBe(false);
  });

  it('denies coaches from managing unattached clients', () => {
    expect(canCoachManageClient(coach, clientA.id, false)).toBe(false);
  });

  it('allows coaches to manage attached clients', () => {
    expect(canCoachManageClient(coach, clientA.id, true)).toBe(true);
  });
});
