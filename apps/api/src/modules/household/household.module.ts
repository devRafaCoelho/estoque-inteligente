import {
  Module,
  type DynamicModule,
  type InjectionToken,
  type OnModuleInit,
  type Type,
} from '@nestjs/common';
import { DomainErrorRegistry } from '../../shared/errors/domain-error.registry.js';
import { HOUSEHOLD_SCOPE_RESOLVER } from '../../shared/household-scope/household-scope.resolver.js';
import { AccountDeletionHooks } from '../account/account-deletion.hook.js';
import {
  HOUSEHOLD_DATA_ATTACHERS,
  type HouseholdDataAttacher,
} from './household-data.attacher.js';
import { HouseholdController } from './household.controller.js';
import { registerHouseholdErrors } from './household.errors.js';
import { HouseholdRepository } from './household.repository.js';
import { HouseholdService } from './household.service.js';
import { InviteRepository } from './invite.repository.js';
import { InviteService } from './invite.service.js';
import { MemberRepository } from './member.repository.js';
import { MembershipService } from './membership.service.js';

@Module({
  controllers: [HouseholdController],
  providers: [
    HouseholdRepository,
    MemberRepository,
    InviteRepository,
    MembershipService,
    HouseholdService,
    InviteService,
    { provide: HOUSEHOLD_SCOPE_RESOLVER, useExisting: MembershipService },
  ],
  exports: [HOUSEHOLD_SCOPE_RESOLVER],
})
export class HouseholdModule implements OnModuleInit {
  /**
   * `imports` traz o módulo de conta e os que exportam cada `attacher`.
   * A composição da aplicação escolhe as implementações (ADR-0022).
   */
  static withDeps(deps: {
    imports: (Type | DynamicModule)[];
    attachers: InjectionToken<HouseholdDataAttacher>[];
  }): DynamicModule {
    return {
      module: HouseholdModule,
      imports: deps.imports,
      providers: [
        {
          provide: HOUSEHOLD_DATA_ATTACHERS,
          inject: deps.attachers,
          useFactory: (...attachers: HouseholdDataAttacher[]) => attachers,
        },
      ],
    };
  }

  constructor(
    private readonly errors: DomainErrorRegistry,
    private readonly deletionHooks: AccountDeletionHooks,
    private readonly households: HouseholdService,
  ) {}

  onModuleInit(): void {
    registerHouseholdErrors(this.errors);
    this.deletionHooks.register({
      beforeDelete: (userId) => this.households.leaveForAccountDeletion(userId),
    });
  }
}
