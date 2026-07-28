import { SetMetadata } from '@nestjs/common';

export const PERMISSION_KEY = 'permission';

export interface PermissionMetadata {
  permission: string;
  resource: string;
}

/**
 * Require a permission on a resource (e.g. `@RequirePermission('READ', 'USERS')`).
 * Pair with `PermissionGuard` on the controller/route.
 */
export const RequirePermission = (permission: string, resource: string) =>
  SetMetadata(PERMISSION_KEY, { permission, resource } satisfies PermissionMetadata);
