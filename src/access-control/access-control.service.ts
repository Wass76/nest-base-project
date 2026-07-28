import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Thin ACL service: checks RoleResourcePermission grants for a user.
 * Seed grants ADMIN full access to starter resources; extend catalog as needed.
 */
@Injectable()
export class AccessControlService {
  constructor(private readonly prisma: PrismaService) {}

  async hasPermission(
    userId: number,
    permissionId: string,
    resourceId: string,
  ): Promise<boolean> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        roleId: true,
        role: {
          select: {
            permissions: {
              where: { resourceId, permissionId },
              select: { permissionId: true },
              take: 1,
            },
          },
        },
      },
    });

    if (!user?.role) return false;
    return user.role.permissions.length > 0;
  }
}
