export interface SendNotificationOptions {
  to: string;
  subject?: string;
  message: string;
  code?: string;
}

export interface NotificationProvider {
  send(options: SendNotificationOptions): Promise<void>;
  sendActivationCode(to: string, code: string): Promise<void>;
  sendResetPasswordCode(to: string, code: string): Promise<void>;
}
