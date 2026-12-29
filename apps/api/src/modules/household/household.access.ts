import type { EventLogger } from '../../shared/logging/logger.js';
import { notMember, notOwner } from './household.errors.js';
import { OWNER, type MemberRow } from './household.mapper.js';
import type { MemberRepository } from './member.repository.js';

type Members = Pick<MemberRepository, 'find'>;

export async function requireMember(
  members: Members,
  householdId: string,
  userId: string,
): Promise<MemberRow> {
  const membership = await members.find(householdId, userId);
  if (!membership) throw notMember();
  return membership;
}

export async function requireOwner(
  members: Members,
  householdId: string,
  userId: string,
): Promise<MemberRow> {
  const membership = await requireMember(members, householdId, userId);
  if (membership.role !== OWNER) throw notOwner();
  return membership;
}

export const logEvent = (
  logger: EventLogger,
  event: string,
  ids: Record<string, string>,
) => logger.info({ event, ...ids }, event);
