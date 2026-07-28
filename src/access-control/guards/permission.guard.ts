import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AccessControlService } from '../access-control.service';
import {
  PERMISSION_KEY,
  PermissionMetadata,
} from '../decorators/require-permission.decorator';
import { E, i18n } from '../../common/i18n';

@Injectable()
export class PermissionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly accessControlService: AccessControlService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const metadata = this.reflector.getAllAndOverride<PermissionMetadata>(
      PERMISSION_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!metadata) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user as
      | { id: number; roleId?: string; role?: { id: string } }
      | undefined;

    if (!user) {
      throw new ForbiddenException(E.accessControl.NOT_AUTHENTICATED);
    }

    const roleId = user.roleId || user.role?.id;
    if (!roleId) {
      throw new ForbiddenException(E.accessControl.NO_ROLE);
    }

    const granted = await this.accessControlService.hasPermission(
      user.id,
      metadata.permission,
      metadata.resource,
    );

    if (!granted) {
      throw new ForbiddenException(
        i18n(E.accessControl.INSUFFICIENT_PERMISSION, {
          permission: metadata.permission,
          resource: metadata.resource,
        }),
      );
    }

    return true;
  }
}
