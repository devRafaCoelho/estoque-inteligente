import {
  createParamDecorator,
  SetMetadata,
  type ExecutionContext,
} from '@nestjs/common';

export interface AuthenticatedUser {
  id: string;
  email: string;
}

export interface RequestWithUser {
  headers: { authorization?: string };
  user?: AuthenticatedUser;
}

export const IS_PUBLIC = 'isPublic';

/** Libera uma rota (ou controller) sem token. */
export const Public = () => SetMetadata(IS_PUBLIC, true);

/** Usuário autenticado pelo guard global. */
export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthenticatedUser | undefined =>
    context.switchToHttp().getRequest<RequestWithUser>().user,
);
