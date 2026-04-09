import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthenticatedUser } from '../types/request.types';
import { E } from '../i18n/error-keys';

export const ADMIN_ROLE_NAME = 'ADMIN';

@Injectable()
export class AdminGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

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
