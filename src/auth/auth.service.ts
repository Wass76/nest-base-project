import { Injectable, UnauthorizedException } from '@nestjs/common';
import { UsersService } from '../users/users.service';
import { HashService } from '../common/services/hash.service';
import { AppLoggerService } from '../common/logging/app-logger.service';
import { TokenService } from './services/token.service';
import { SignupDto } from './dto/signup.dto';
import { LoginDto } from './dto/login.dto';
import { AuthResponseDto } from './dto/auth-response.dto';
import { UserResponseDto } from '../users/dto/user-response.dto';
import { E } from '../common/i18n/error-keys';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly hashService: HashService,
    private readonly tokenService: TokenService,
    private readonly logger: AppLoggerService,
  ) {
    this.logger.setContext('AuthService');
  }

  async signup(dto: SignupDto): Promise<AuthResponseDto> {
    const hashedPassword = await this.hashService.hash(dto.password);
    const user = await this.usersService.create(
      {
        firstName: dto.firstName,
        lastName: dto.lastName,
        email: dto.email,
        password: dto.password,
      },
      hashedPassword,
    );
    return this.buildAuthResponse(user);
  }

  async login(dto: LoginDto): Promise<AuthResponseDto> {
    const user = await this.usersService.findByEmail(dto.email);
    if (!user || !user.password) {
      throw new UnauthorizedException(E.auth.INVALID_CREDENTIALS);
    }
    const valid = await this.hashService.compare(dto.password, user.password);
    if (!valid) {
      throw new UnauthorizedException(E.auth.INVALID_CREDENTIALS);
    }
    if (!user.isActive || user.isBlocked) {
      throw new UnauthorizedException(E.auth.ACCOUNT_BLOCKED);
    }
    return this.buildAuthResponse(this.usersService.toResponse(user));
  }

  async refresh(refreshToken: string): Promise<AuthResponseDto> {
    const pair = await this.tokenService.refreshTokens(refreshToken);
    if (!pair) {
      throw new UnauthorizedException(E.auth.INVALID_OR_EXPIRED_REFRESH_TOKEN);
    }

    const payload = this.decodeAccessPayload(pair.accessToken);
    const user = await this.usersService.findById(payload.sub);
    if (!user || !user.isActive) {
      throw new UnauthorizedException(E.auth.INVALID_OR_EXPIRED_REFRESH_TOKEN);
    }

    return {
      accessToken: pair.accessToken,
      refreshToken: pair.refreshToken,
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        roleId: user.roleId,
        role: user.role,
      },
    };
  }

  async logout(
    userId: number,
    accessToken: string,
    refreshToken?: string,
  ): Promise<{ message: string }> {
    if (this.tokenService.instantSessionRevoke) {
      await this.tokenService.blacklistAccessToken(
        accessToken,
        userId,
        'logout',
      );
    }
    if (refreshToken) {
      await this.tokenService.revokeRefreshToken(refreshToken, 'logout');
    }
    this.logger.log(`User logged out: ${userId}`);
    return { message: 'Logged out successfully' };
  }

  async logoutAll(
    userId: number,
    accessToken: string,
  ): Promise<{ message: string; revokedSessions: number }> {
    if (this.tokenService.instantSessionRevoke) {
      await this.tokenService.blacklistAccessToken(
        accessToken,
        userId,
        'logout_all',
      );
    }
    const revokedSessions = await this.tokenService.revokeAllUserTokens(
      userId,
      'logout_all',
    );
    this.logger.log(`User logged out of all sessions: ${userId}`);
    return {
      message: 'Logged out from all sessions',
      revokedSessions,
    };
  }

  private async buildAuthResponse(
    user: UserResponseDto,
  ): Promise<AuthResponseDto> {
    const pair = await this.tokenService.generateTokenPair({
      sub: user.id,
      email: user.email,
      roleId: user.roleId,
      roleName: user.role?.name ?? null,
    });

    return {
      accessToken: pair.accessToken,
      refreshToken: pair.refreshToken,
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        roleId: user.roleId,
        role: user.role,
      },
    };
  }

  private decodeAccessPayload(accessToken: string): { sub: number } {
    const parts = accessToken.split('.');
    if (parts.length < 2) {
      throw new UnauthorizedException(E.auth.INVALID_OR_EXPIRED_REFRESH_TOKEN);
    }
    const json = Buffer.from(parts[1], 'base64url').toString('utf8');
    return JSON.parse(json) as { sub: number };
  }
}
