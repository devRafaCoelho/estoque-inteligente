import { Module, type DynamicModule } from '@nestjs/common';
import type { AppConfig } from './shared/config/config.js';
import { ConfigModule } from './shared/config/config.module.js';
import { DatabaseModule } from './shared/database/database.module.js';
import { createLogger, type AppLogger } from './shared/logging/logger.js';
import { loggingModule } from './shared/logging/logging.module.js';

@Module({})
export class AppModule {
  static forRoot(
    config: AppConfig,
    logger: AppLogger = createLogger(config),
  ): DynamicModule {
    return {
      module: AppModule,
      imports: [
        ConfigModule.forRoot(config),
        loggingModule(logger),
        DatabaseModule,
      ],
    };
  }
}
