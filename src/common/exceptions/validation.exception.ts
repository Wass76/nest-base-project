import { BadRequestException } from '@nestjs/common';

export class ValidationException extends BadRequestException {
  public readonly i18nKey?: string;
  public readonly i18nArgs?: Record<string, string>;

  constructor(
    message: string,
    errors?: Record<string, string[]>,
    i18nKey?: string,
    i18nArgs?: Record<string, string>,
  ) {
    super({
      message,
      errors,
    });
    this.i18nKey = i18nKey;
    this.i18nArgs = i18nArgs;
  }
}
