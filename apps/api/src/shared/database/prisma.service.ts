import { Inject, Injectable, type OnApplicationShutdown } from '@nestjs/common';
import { PrismaClient } from '../../generated/prisma/client.js';
import { APP_CONFIG, type AppConfig } from '../config/config.js';
import { TracedPrismaPg } from '../telemetry/db-tracing.js';

/**
 * Acesso ao banco para os repositórios. Não chama `$connect` na subida:
 * a conexão acontece na primeira consulta, então a API sobe sem o banco.
 */
@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnApplicationShutdown
{
  constructor(@Inject(APP_CONFIG) config: AppConfig) {
    super({
      adapter: new TracedPrismaPg({
        connectionString: config.databaseUrl,
        // Pool enxuto para o Neon e a única instância do Render.
        max: 5,
        idleTimeoutMillis: 30_000,
        connectionTimeoutMillis: 10_000,
      }),
    });
  }

  async onApplicationShutdown(): Promise<void> {
    await this.$disconnect();
  }
}
