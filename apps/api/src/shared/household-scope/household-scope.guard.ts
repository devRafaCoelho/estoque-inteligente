import {
  createParamDecorator,
  Inject,
  Injectable,
  UnauthorizedException,
  UseGuards,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import type { RequestWithUser } from '../auth/auth.decorators.js';
import type { HouseholdScope } from './household-scope.js';
import {
  HOUSEHOLD_SCOPE_RESOLVER,
  type HouseholdScopeResolver,
} from './household-scope.resolver.js';

interface RequestWithScope extends RequestWithUser {
  scope?: HouseholdScope;
}

/** Resolve o escopo uma única vez por requisição, depois da autenticação. */
@Injectable()
export class HouseholdScopeGuard implements CanActivate {
  constructor(
    @Inject(HOUSEHOLD_SCOPE_RESOLVER)
    private readonly resolver: HouseholdScopeResolver,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<RequestWithScope>();
    if (!req.user) {
      throw new UnauthorizedException('Token de autenticação ausente');
    }
    req.scope ??= await this.resolver.resolve(req.user.id);
    return true;
  }
}

/** Exige o escopo da pessoa autenticada na rota ou no controller. */
export const Scoped = () => UseGuards(HouseholdScopeGuard);

/** Escopo resolvido por `@Scoped()`. */
export const CurrentScope = createParamDecorator(
  (_data: unknown, context: ExecutionContext): HouseholdScope => {
    const { scope } = context.switchToHttp().getRequest<RequestWithScope>();
    if (!scope) throw new Error('Rota sem @Scoped().');
    return scope;
  },
);
