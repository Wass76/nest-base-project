import { Module } from '@nestjs/common';
import { AccessControlService } from './access-control.service';
import { PermissionGuard } from './guards/permission.guard';
import { PrismaModule } from '../prisma/prisma.module';

/**
 * Thin ACL stub: PermissionGuard + AccessControlService.
 * Seed role_resource_permissions for ADMIN; add resources as you grow.
 */
@Module({
  imports: [PrismaModule],
  providers: [AccessControlService, PermissionGuard],
  exports: [AccessControlService, PermissionGuard],
})
export class AccessControlModule {}
