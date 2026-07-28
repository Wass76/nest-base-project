import {
  Controller,
  Post,
  Body,
  Req,
  Headers,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { AuthService } from './auth.service';
import { SignupDto } from './dto/signup.dto';
import { LoginDto } from './dto/login.dto';
import { RefreshTokenDto } from './dto/refresh.dto';
import { LogoutDto } from './dto/logout.dto';
import { AuthResponseDto } from './dto/auth-response.dto';
import { Public } from './decorators/public.decorator';
import { ApiStandardJwtErrors } from '../common/swagger/api-standard-responses';
import type { AuthenticatedRequest } from '../common/types/request.types';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('signup')
  @ApiOperation({ summary: 'Create a new account' })
  @ApiResponse({
    status: 201,
    description: 'User registered',
    type: AuthResponseDto,
  })
  async signup(@Body() dto: SignupDto): Promise<AuthResponseDto> {
    return this.authService.signup(dto);
  }

  @Public()
  @Post('login')
  @ApiOperation({ summary: 'Login with email and password' })
  @ApiResponse({
    status: 200,
    description: 'Login successful',
    type: AuthResponseDto,
  })
  async login(@Body() dto: LoginDto): Promise<AuthResponseDto> {
    return this.authService.login(dto);
  }

  @Public()
  @Post('refresh')
  @ApiOperation({ summary: 'Refresh access token (rotates refresh token)' })
  @ApiResponse({
    status: 200,
    description: 'New tokens',
    type: AuthResponseDto,
  })
  async refresh(@Body() dto: RefreshTokenDto): Promise<AuthResponseDto> {
    return this.authService.refresh(dto.refreshToken);
  }

  @Post('logout')
  @ApiBearerAuth()
  @ApiStandardJwtErrors({ include403: false, include404: false })
  @ApiOperation({
    summary: 'Logout current session',
    description:
      'Revokes the provided refresh token. When INSTANT_SESSION_REVOKE=true, also blacklists the access JWT.',
  })
  @ApiResponse({ status: 200, description: 'Logged out' })
  async logout(
    @Req() req: AuthenticatedRequest,
    @Headers('authorization') authHeader: string,
    @Body() dto: LogoutDto,
  ): Promise<{ message: string }> {
    const accessToken = authHeader?.replace(/^Bearer\s+/i, '') ?? '';
    return this.authService.logout(req.user.id, accessToken, dto.refreshToken);
  }

  @Post('logout-all')
  @ApiBearerAuth()
  @ApiStandardJwtErrors({ include403: false, include404: false })
  @ApiOperation({
    summary: 'Logout all sessions',
    description:
      'Revokes every refresh token for the user. When INSTANT_SESSION_REVOKE=true, also blacklists the current access JWT.',
  })
  @ApiResponse({ status: 200, description: 'Logged out from all sessions' })
  async logoutAll(
    @Req() req: AuthenticatedRequest,
    @Headers('authorization') authHeader: string,
  ): Promise<{ message: string; revokedSessions: number }> {
    const accessToken = authHeader?.replace(/^Bearer\s+/i, '') ?? '';
    return this.authService.logoutAll(req.user.id, accessToken);
  }
}
