import { Injectable } from '@nestjs/common';

export enum CodeType {
  NUMERIC = 'numeric',
  ALPHANUMERIC = 'alphanumeric',
}

@Injectable()
export class RandomCodeService {
  private readonly NUMERIC_CHARS = '0123456789';
  private readonly ALPHANUMERIC_CHARS =
    'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';

  generate(length: number, type: CodeType = CodeType.ALPHANUMERIC): string {
    const chars =
      type === CodeType.NUMERIC ? this.NUMERIC_CHARS : this.ALPHANUMERIC_CHARS;

    let result = '';
    const randomValues = new Uint32Array(length);
    crypto.getRandomValues(randomValues);

    for (let i = 0; i < length; i++) {
      result += chars[randomValues[i] % chars.length];
    }

    return result;
  }

  generateActivationCode(): string {
    return this.generate(6, CodeType.NUMERIC);
  }

  generateResetCode(): string {
    return this.generate(6, CodeType.NUMERIC);
  }
}
