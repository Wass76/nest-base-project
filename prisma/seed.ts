import { PrismaClient, RoleName } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

const ADMIN_EMAIL = 'admin@example.com';
const ADMIN_PASSWORD = 'Admin123!';

const PERMISSIONS = ['READ', 'EDIT', 'ADD', 'DELETE', 'EXPORT'] as const;

const RESOURCES: Array<{ id: string; name: string; description: string }> = [
  { id: 'USERS', name: 'Users', description: 'User management' },
  { id: 'SYSTEM_LOGS', name: 'System Logs', description: 'Application log files' },
  {
    id: 'ACCESS_MANAGE',
    name: 'Access Control',
    description: 'Roles and permissions management',
  },
];

async function main() {
  const userRole = await prisma.role.upsert({
    where: { name: RoleName.USER },
    update: {},
    create: { name: RoleName.USER },
  });
  const adminRole = await prisma.role.upsert({
    where: { name: RoleName.ADMIN },
    update: {},
    create: { name: RoleName.ADMIN },
  });

  for (const id of PERMISSIONS) {
    await prisma.permission.upsert({
      where: { id },
      update: { name: id },
      create: { id, name: id },
    });
  }

  for (const resource of RESOURCES) {
    await prisma.accessResource.upsert({
      where: { id: resource.id },
      update: {
        name: resource.name,
        description: resource.description,
      },
      create: resource,
    });
  }

  // Grant ADMIN every permission on every starter resource
  for (const resource of RESOURCES) {
    for (const permissionId of PERMISSIONS) {
      await prisma.roleResourcePermission.upsert({
        where: {
          roleId_resourceId_permissionId: {
            roleId: adminRole.id,
            resourceId: resource.id,
            permissionId,
          },
        },
        update: {},
        create: {
          roleId: adminRole.id,
          resourceId: resource.id,
          permissionId,
        },
      });
    }
  }

  const hashed = await bcrypt.hash(ADMIN_PASSWORD, 10);
  await prisma.user.upsert({
    where: { email: ADMIN_EMAIL.toLowerCase() },
    update: {},
    create: {
      email: ADMIN_EMAIL.toLowerCase(),
      firstName: 'Admin',
      lastName: 'User',
      password: hashed,
      roleId: adminRole.id,
      isActive: true,
    },
  });

  console.log('Seed OK: roles USER/ADMIN, ACL catalog, admin user', ADMIN_EMAIL);
  console.log('USER role id:', userRole.id);
  console.log('ADMIN role id:', adminRole.id);
}

main()
  .then(() => prisma.$disconnect())
  .catch((e) => {
    console.error(e);
    prisma.$disconnect();
    process.exit(1);
  });
