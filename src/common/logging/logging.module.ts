import { Module, Global } from '@nestjs/common';
import { ClsModule } from 'nestjs-cls';
import { v4 as uuidv4 } from 'uuid';
import { AppLoggerService } from './app-logger.service';
import { LogsController } from './logs.controller';
import { AccessControlModule } from '../../access-control/access-control.module';

@Global()
@Module({
  imports: [
    AccessControlModule,
    ClsModule.forRoot({
      global: true,
      middleware: {
        mount: true,
        generateId: true,
        idGenerator: () => uuidv4(),
        setup: (cls, req) => {
          cls.set('requestId', cls.get('CLS_ID'));
          cls.set('requestPath', req.url);
          cls.set('requestMethod', req.method);
        },
      },
    }),
  ],
  controllers: [LogsController],
  providers: [AppLoggerService],
  exports: [AppLoggerService, ClsModule],
})
export class LoggingModule {}
