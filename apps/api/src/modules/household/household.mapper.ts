import type {
  Household,
  HouseholdInvite,
  HouseholdMember,
} from '@estoque/contracts';
import type {
  Household as HouseholdRow,
  HouseholdInvite as InviteRow,
  HouseholdMember as MemberRow,
} from '../../generated/prisma/client.js';

export type { HouseholdRow, InviteRow, MemberRow };

export const OWNER = 'owner';
export const MEMBER = 'member';

interface MemberProfile {
  email: string;
  firstName: string;
  lastName: string | null;
  avatarUrl: string | null;
}

export const toHousehold = (row: HouseholdRow): Household => ({
  id: row.id,
  name: row.name,
  ownerUserId: row.ownerUserId,
  createdAt: row.createdAt.toISOString(),
  updatedAt: row.updatedAt.toISOString(),
});

/** Sem perfil, os dados pessoais saem nulos, como no vínculo próprio. */
export const toMember = (
  row: MemberRow,
  profile?: MemberProfile,
): HouseholdMember => ({
  id: row.id,
  householdId: row.householdId,
  userId: row.userId,
  role: row.role,
  joinedAt: row.joinedAt.toISOString(),
  email: profile?.email || null,
  firstName: profile?.firstName || null,
  lastName: profile?.lastName || null,
  avatarUrl: profile?.avatarUrl || null,
});

export const toInvite = (row: InviteRow): HouseholdInvite => ({
  id: row.id,
  householdId: row.householdId,
  email: row.email,
  role: row.role,
  expiresAt: row.expiresAt.toISOString(),
  createdAt: row.createdAt.toISOString(),
});
