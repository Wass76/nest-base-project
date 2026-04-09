import { Module } from '@nestjs/common';
import { QueryBuilderService } from './query-builder.service';
import { NotificationService } from './notification.service';
import { EmailProvider } from './providers/email.provider';
import { HashService } from './hash.service';
import { RandomCodeService } from './random-code.service';

@Module({
  providers: [
    QueryBuilderService,
    NotificationService,
    EmailProvider,
    HashService,
    RandomCodeService,
  ],
  exports: [
    QueryBuilderService,
    NotificationService,
    HashService,
    RandomCodeService,
  ],
})
export class CommonServicesModule {}
