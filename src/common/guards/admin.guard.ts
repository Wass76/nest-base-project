import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { AuthenticatedUser } from '../types/request.types';
import { E } from '../i18n/error-keys';

export const ADMIN_ROLE_NAME = 'ADMIN';

/**
 * Requires an authenticated user with roleName === ADMIN.
 * Use after the global JwtAuthGuard (do not mark the route @Public).
 */
@Injectable()
export class AdminGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const user = request.user as AuthenticatedUser | undefined;
    if (!user) {
      throw new ForbiddenException(E.accessControl.NOT_AUTHENTICATED);
    }
    if (user.roleName !== ADMIN_ROLE_NAME) {
      throw new ForbiddenException(E.accessControl.INSUFFICIENT_PERMISSION);
    }
    return true;
  }
}
