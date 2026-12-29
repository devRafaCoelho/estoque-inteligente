import { HealthResponseSchema, type HealthResponse } from '@estoque/contracts';
import { Controller, Get, SerializeOptions } from '@nestjs/common';
import { Public } from '../auth/auth.decorators.js';

@Controller('health')
export class HealthController {
  /** Não consulta o banco, para não manter o Neon acordado. */
  @Public()
  @Get()
  @SerializeOptions({ schema: HealthResponseSchema })
  check(): HealthResponse {
    return { status: 'ok' };
  }
}
