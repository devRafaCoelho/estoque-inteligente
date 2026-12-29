import {
  applyDecorators,
  HttpStatus,
  SerializeOptions,
  type INestApplication,
} from '@nestjs/common';
import { ApiResponse, DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import type { ZodType } from 'zod';

export const OPENAPI_PATH = 'api/docs';

/** Valida a resposta com o contrato e a documenta no OpenAPI. */
export function ContractResponse(
  schema: ZodType,
  options: { status?: number; description?: string } = {},
) {
  return applyDecorators(
    SerializeOptions({ schema }),
    ApiResponse({
      status: options.status ?? HttpStatus.OK,
      description: options.description,
      standardSchema: schema,
    }),
  );
}

export function setupOpenApi(app: INestApplication): void {
  const config = new DocumentBuilder()
    .setTitle('Estoque Inteligente API')
    .setDescription('Rotas atendidas pela API Nest.')
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup(OPENAPI_PATH, app, document, { raw: ['json'] });
}
