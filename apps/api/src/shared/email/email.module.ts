import { Global, Module } from '@nestjs/common';
import { PinoLogger } from 'nestjs-pino';
import { APP_CONFIG, type AppConfig } from '../config/config.js';
import { EMAIL_SENDER } from './email-sender.js';
import { PreviewEmailSender } from './preview-email-sender.js';
import { SafeEmail } from './safe-email.js';

@Global()
@Module({
  providers: [
    {
      provide: EMAIL_SENDER,
      inject: [APP_CONFIG, PinoLogger],
      useFactory: (config: AppConfig, logger: PinoLogger) =>
        new PreviewEmailSender(config, logger),
    },
    SafeEmail,
  ],
  exports: [SafeEmail, EMAIL_SENDER],
})
export class EmailModule {}
