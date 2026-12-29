import { Inject, Injectable } from '@nestjs/common';
import { JwtService, type JwtSignOptions } from '@nestjs/jwt';
import { APP_CONFIG, type AppConfig } from '../config/config.js';
import type { AuthenticatedUser } from './auth.decorators.js';

/** Emite o mesmo JWT que a API legada emitia. */
@Injectable()
export class TokenIssuer {
  private readonly options: JwtSignOptions;

  constructor(
    private readonly jwt: JwtService,
    @Inject(APP_CONFIG) config: AppConfig,
  ) {
    this.options = {
      algorithm: 'HS256',
      expiresIn: config.jwtExpiration as JwtSignOptions['expiresIn'],
    };
    // Falha na subida se a validade configurada for inválida.
    this.jwt.sign({}, this.options);
  }

  issue(user: AuthenticatedUser): string {
    return this.jwt.sign({ sub: user.id, email: user.email }, this.options);
  }
}
