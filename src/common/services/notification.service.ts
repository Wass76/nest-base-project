import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EmailProvider } from './providers/email.provider';
import { NotificationProvider } from './providers/notification-provider.interface';

export enum NotificationProviderType {
  EMAIL = 'email',
}

@Injectable()
export class NotificationService {
  private readonly logger = new Logger(NotificationService.name);
  private readonly provider: NotificationProvider;

  constructor(
    private configService: ConfigService,
    private emailProvider: EmailProvider,
  ) {
    this.provider = this.emailProvider;
    this.logger.log('Using Email as notification provider');
  }

  async send(
    to: string,
    subject: string,
    message: string,
    code?: string,
  ): Promise<void> {
    await this.provider.send({ to, subject, message, code });
  }

  async sendActivationCode(to: string, code: string): Promise<void> {
    await this.provider.sendActivationCode(to, code);
  }

  async sendResetPasswordCode(to: string, code: string): Promise<void> {
    await this.provider.sendResetPasswordCode(to, code);
  }
}
