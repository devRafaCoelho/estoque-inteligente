import { Module, type OnModuleInit } from '@nestjs/common';
import { DomainErrorRegistry } from '../../shared/errors/domain-error.registry.js';
import { HOUSEHOLD_SCOPE_RESOLVER } from '../../shared/household-scope/household-scope.resolver.js';
import { registerHouseholdErrors } from './household.errors.js';
import { HouseholdRepository } from './household.repository.js';
import { InviteRepository } from './invite.repository.js';
import { MemberRepository } from './member.repository.js';
import { MembershipService } from './membership.service.js';

@Module({
  providers: [
    HouseholdRepository,
    MemberRepository,
    InviteRepository,
    MembershipService,
    { provide: HOUSEHOLD_SCOPE_RESOLVER, useExisting: MembershipService },
  ],
  exports: [HOUSEHOLD_SCOPE_RESOLVER],
})
export class HouseholdModule implements OnModuleInit {
  constructor(private readonly errors: DomainErrorRegistry) {}

  onModuleInit(): void {
    registerHouseholdErrors(this.errors);
  }
}
