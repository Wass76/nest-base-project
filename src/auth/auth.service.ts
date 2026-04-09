import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { UsersService } from '../users/users.service';
import { HashService } from '../common/services/hash.service';
import { AppLoggerService } from '../common/logging/app-logger.service';
import { SignupDto } from './dto/signup.dto';
import { LoginDto } from './dto/login.dto';
import { AuthResponseDto } from './dto/auth-response.dto';
import { UserResponseDto } from '../users/dto/user-response.dto';
import { E } from '../common/i18n/error-keys';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly usersService: UsersService,
    private readonly hashService: HashService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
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
    try {
      const payload = this.jwtService.verify(refreshToken, {
        secret: this.configService.get<string>('JWT_SECRET'),
      });
      const user = await this.usersService.findById(payload.sub);
      if (!user || !user.isActive) {
        throw new UnauthorizedException(
          E.auth.INVALID_OR_EXPIRED_REFRESH_TOKEN,
        );
      }
      return this.buildAuthResponse(user);
    } catch {
      throw new UnauthorizedException(E.auth.INVALID_OR_EXPIRED_REFRESH_TOKEN);
    }
  }

  async logout(): Promise<{ message: string }> {
    return { message: 'Logged out successfully' };
  }

  private buildAuthResponse(user: UserResponseDto): AuthResponseDto {
    const payload = {
      sub: user.id,
      email: user.email,
      roleId: user.roleId,
      roleName: user.role?.name ?? null,
    };
    const accessExpires = this.configService.get<string>(
      'JWT_EXPIRES_IN',
      '15m',
    );
    const refreshExpires = this.configService.get<string>(
      'REFRESH_TOKEN_EXPIRES_IN',
      '7d',
    );
    const accessToken = this.jwtService.sign(payload, {
      expiresIn: accessExpires as any,
    });
    const refreshToken = this.jwtService.sign(payload, {
      expiresIn: refreshExpires as any,
    });
    return {
      accessToken,
      refreshToken,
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
}
