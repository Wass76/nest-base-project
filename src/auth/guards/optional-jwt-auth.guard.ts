import { Injectable, ExecutionContext } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { TokenService } from '../services/token.service';

/**
 * Like JwtAuthGuard but never rejects: missing/invalid JWT → guest (`req.user = null`).
 * Valid non-blacklisted JWT sets `req.user`. Use on hybrid public+auth routes.
 *
 * Apply with `@UseGuards(OptionalJwtAuthGuard)` and mark the route `@Public()`
 * so the global JwtAuthGuard does not reject guests first.
 */
@Injectable()
export class OptionalJwtAuthGuard extends AuthGuard('jwt') {
  constructor(private readonly tokenService: TokenService) {
    super();
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    try {
      const result = await super.canActivate(context);
      if (!result) return true;

      if (this.tokenService.instantSessionRevoke) {
        const request = context.switchToHttp().getRequest();
        const authHeader = request.headers.authorization as string | undefined;
        if (authHeader) {
          const token = authHeader.replace(/^Bearer\s+/i, '');
          if (await this.tokenService.isTokenBlacklisted(token)) {
            request.user = null;
            return true;
          }
        }
      }
      return true;
    } catch {
      return true;
    }
  }

  handleRequest<TUser = unknown>(
    _err: Error | null,
    user: TUser,
  ): TUser | null {
    return (user ?? null) as TUser | null;
  }
}
