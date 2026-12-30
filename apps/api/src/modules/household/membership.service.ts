import { Inject, Injectable } from '@nestjs/common';
import {
  householdScope,
  type HouseholdScope,
} from '../../shared/household-scope/household-scope.js';
import type { HouseholdScopeResolver } from '../../shared/household-scope/household-scope.resolver.js';
import { MemberRepository } from './member.repository.js';

@Injectable()
export class MembershipService implements HouseholdScopeResolver {
  constructor(
    @Inject(MemberRepository)
    private readonly members: Pick<MemberRepository, 'findByUser' | 'list'>,
  ) {}

  async resolve(userId: string): Promise<HouseholdScope> {
    const membership = await this.members.findByUser(userId);
    return householdScope(userId, membership?.householdId ?? null);
  }

  async memberIds(scope: HouseholdScope): Promise<string[]> {
    if (!scope.householdId) return [scope.userId];
    const members = await this.members.list(scope.householdId);
    return members.length ? members.map((m) => m.userId) : [scope.userId];
  }

  async isOwner(scope: HouseholdScope): Promise<boolean> {
    if (!scope.householdId) return true;
    const membership = await this.members.findByUser(scope.userId);
    return (
      membership?.householdId === scope.householdId &&
      membership.role === 'owner'
    );
  }
}
