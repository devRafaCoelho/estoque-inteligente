import { HealthResponseSchema, type HealthResponse } from '@estoque/contracts';
import { Controller, Get } from '@nestjs/common';
import { Public } from '../auth/auth.decorators.js';
import { ContractResponse } from '../openapi/openapi.js';

@Controller('health')
export class HealthController {
  /** Não consulta o banco, para não manter o Neon acordado. */
  @Public()
  @Get()
  @ContractResponse(HealthResponseSchema, { description: 'A API está no ar' })
  check(): HealthResponse {
    return { status: 'ok' };
  }
}
