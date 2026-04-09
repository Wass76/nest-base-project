import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';
import {
  NotificationProvider,
  SendNotificationOptions,
} from './notification-provider.interface';

@Injectable()
export class EmailProvider implements NotificationProvider {
  private readonly logger = new Logger(EmailProvider.name);
  private transporter: nodemailer.Transporter;

  constructor(private configService: ConfigService) {
    const host = this.configService.get<string>('SMTP_HOST');
    const port = this.configService.get<number>('SMTP_PORT', 587);

    this.logger.log(`Initializing email transport: ${host}:${port}`);

    this.transporter = nodemailer.createTransport({
      host,
      port,
      secure: this.configService.get<boolean>('EMAIL_SECURE', false),
      tls: {
        rejectUnauthorized:
          this.configService.get<string>(
            'SMTP_TLS_REJECT_UNAUTHORIZED',
            'true',
          ) === 'true',
      },
      auth: {
        user: this.configService.get<string>('SMTP_USER'),
        pass: this.configService.get<string>('SMTP_PASS'),
      },
    });
  }

  async send(options: SendNotificationOptions): Promise<void> {
    const from =
      this.configService.get<string>('SMTP_FROM_EMAIL') ||
      this.configService.get<string>('SMTP_USER') ||
      'noreply@example.com';

    try {
      await this.transporter.sendMail({
        from,
        to: options.to,
        subject: options.subject || 'Notification',
        text: options.message,
        html: this.formatHtmlMessage(options.message, options.code),
      });
      this.logger.log(`Email sent successfully to ${options.to}`);
    } catch (error) {
      this.logger.error(`Failed to send email to ${options.to}:`, error);
      throw error;
    }
  }

  async sendActivationCode(to: string, code: string): Promise<void> {
    const message = `Your activation code is: ${code}. This code will expire in 24 hours.`;
    await this.send({
      to,
      subject: 'Account Activation Code',
      message,
      code,
    });
  }

  async sendResetPasswordCode(to: string, code: string): Promise<void> {
    const message = `Your password reset code is: ${code}. This code will expire in 1 hour.`;
    await this.send({
      to,
      subject: 'Password Reset Code',
      message,
      code,
    });
  }

  private formatHtmlMessage(message: string, code?: string): string {
    let html = `<p>${message.replace(/\n/g, '<br>')}</p>`;
    if (code) {
      html += `<p style="font-size: 24px; font-weight: bold; color: #007bff; letter-spacing: 2px;">${code}</p>`;
    }
    return html;
  }
}
