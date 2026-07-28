import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags, ApiOperation } from '@nestjs/swagger';
import { AdminGuard } from '../common/guards/admin.guard';
import { PermissionGuard } from '../access-control/guards/permission.guard';
import { RequirePermission } from '../access-control/decorators/require-permission.decorator';
import { UsersService } from './users.service';
import { EntityNotFoundException } from '../common/exceptions/not-found.exception';
import { ApiStandardAdminErrors } from '../common/swagger/api-standard-responses';

@ApiTags('Admin – Users')
@ApiBearerAuth()
@Controller('admin/users')
@UseGuards(AdminGuard, PermissionGuard)
@RequirePermission('READ', 'USERS')
export class AdminUsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  @ApiOperation({ summary: 'List all users with pagination' })
  @ApiStandardAdminErrors()
  async list(@Query('limit') limit?: string, @Query('skip') skip?: string) {
    const l = limit
      ? Math.min(100, Math.max(1, parseInt(limit, 10) || 10))
      : 10;
    const s = skip ? Math.max(0, parseInt(skip, 10) || 0) : 0;
    return this.usersService.findAllAdmin(l, s);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get user by id' })
  @ApiStandardAdminErrors()
  async getOne(@Param('id') id: string) {
    const userId = parseInt(id, 10);
    if (Number.isNaN(userId)) throw new EntityNotFoundException('User', id);
    const user = await this.usersService.findByIdWithStats(userId);
    if (!user) throw new EntityNotFoundException('User', id);
    return user;
  }
}
