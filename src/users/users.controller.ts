import { Controller, Get, Put, Body, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiTags, ApiOperation } from '@nestjs/swagger';
import { UsersService } from './users.service';
import { UserResponseDto } from './dto/user-response.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import type { AuthenticatedRequest } from '../common/types/request.types';
import { EntityNotFoundException } from '../common/exceptions/not-found.exception';
import { ApiStandardJwtErrors } from '../common/swagger/api-standard-responses';

@ApiTags('Users')
@ApiBearerAuth()
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('me')
  @ApiOperation({ summary: 'Current user profile' })
  @ApiStandardJwtErrors({ include403: false })
  async getMe(@Req() req: AuthenticatedRequest): Promise<UserResponseDto> {
    const user = await this.usersService.findById(req.user.id);
    if (!user) throw new EntityNotFoundException('User', String(req.user.id));
    return user;
  }

  @Put('me')
  @ApiOperation({ summary: 'Update current user profile' })
  @ApiStandardJwtErrors({ include403: false })
  async updateMe(
    @Req() req: AuthenticatedRequest,
    @Body() dto: UpdateUserDto,
  ): Promise<UserResponseDto> {
    return this.usersService.update(req.user.id, dto);
  }
}
