import { Injectable, Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../prisma/prisma.service';
import * as crypto from 'crypto';

export interface TokenPayload {
  sub: number;
  email: string;
  roleId?: string | null;
  roleName?: string | null;
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

export interface DeviceInfo {
  ipAddress?: string;
  userAgent?: string;
  deviceFingerprint?: string;
}

@Injectable()
export class TokenService {
  private readonly logger = new Logger(TokenService.name);
  private readonly refreshTokenExpiryDays: number;
  readonly instantSessionRevoke: boolean;
  readonly singleDeviceLogin: boolean;

  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    this.refreshTokenExpiryDays = this.resolveRefreshExpiryDays();
    this.instantSessionRevoke =
      this.configService
        .get<string>('INSTANT_SESSION_REVOKE', 'false')
        .toLowerCase() === 'true';
    this.singleDeviceLogin =
      this.configService
        .get<string>('SINGLE_DEVICE_LOGIN', 'false')
        .toLowerCase() === 'true';
  }

  private resolveRefreshExpiryDays(): number {
    const days = Number(
      this.configService.get('REFRESH_TOKEN_EXPIRY_DAYS', 7),
    );
    if (Number.isFinite(days) && days > 0) return days;

    // Fallback: parse "7d" style from REFRESH_TOKEN_EXPIRES_IN
    const legacy = this.configService.get<string>(
      'REFRESH_TOKEN_EXPIRES_IN',
      '7d',
    );
    const match = /^(\d+)d$/i.exec(legacy ?? '');
    return match ? Number(match[1]) : 7;
  }

  private generateSecureToken(): string {
    return crypto.randomBytes(64).toString('hex');
  }

  private hashToken(token: string): string {
    return crypto.createHash('sha256').update(token).digest('hex');
  }

  /**
   * Issue access JWT + opaque refresh token (hashed in DB).
   * When SINGLE_DEVICE_LOGIN=true, revokes other refresh tokens first.
   */
  async generateTokenPair(
    payload: TokenPayload,
    deviceInfo?: DeviceInfo,
  ): Promise<TokenPair> {
    if (this.singleDeviceLogin) {
      await this.revokeAllUserTokens(payload.sub, 'single_device_login');
    }

    const accessToken = this.jwtService.sign({
      sub: payload.sub,
      email: payload.email,
      roleId: payload.roleId ?? undefined,
      roleName: payload.roleName ?? undefined,
    });

    const refreshToken = this.generateSecureToken();
    const refreshTokenHash = this.hashToken(refreshToken);
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + this.refreshTokenExpiryDays);

    await this.prisma.refreshToken.create({
      data: {
        userId: payload.sub,
        tokenHash: refreshTokenHash,
        deviceInfo: deviceInfo?.deviceFingerprint,
        ipAddress: deviceInfo?.ipAddress,
        userAgent: deviceInfo?.userAgent,
        expiresAt,
      },
    });

    this.logger.log(`Generated token pair for user: ${payload.sub}`);
    return { accessToken, refreshToken };
  }

  async refreshTokens(
    refreshToken: string,
    deviceInfo?: DeviceInfo,
  ): Promise<TokenPair | null> {
    const refreshTokenHash = this.hashToken(refreshToken);
    const storedToken = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: refreshTokenHash },
      include: { user: { include: { role: true } } },
    });

    if (!storedToken) {
      this.logger.warn('Refresh token not found');
      return null;
    }

    if (storedToken.isRevoked) {
      this.logger.warn(
        `Attempt to use revoked refresh token for user: ${storedToken.userId}`,
      );
      await this.revokeAllUserTokens(
        storedToken.userId,
        'potential_token_theft',
      );
      return null;
    }

    if (new Date() > storedToken.expiresAt) {
      this.logger.warn(
        `Expired refresh token used for user: ${storedToken.userId}`,
      );
      return null;
    }

    const user = storedToken.user;
    if (!user || user.isDeleted || user.isBlocked || !user.isActive) {
      this.logger.warn(
        `User account invalid for refresh: ${storedToken.userId}`,
      );
      return null;
    }

    await this.prisma.refreshToken.update({
      where: { id: storedToken.id },
      data: {
        isRevoked: true,
        revokedAt: new Date(),
        revokedReason: 'token_rotation',
        lastUsedAt: new Date(),
      },
    });

    return this.generateTokenPair(
      {
        sub: user.id,
        email: user.email,
        roleId: user.roleId,
        roleName: user.role?.name ?? null,
      },
      deviceInfo,
    );
  }

  async revokeRefreshToken(
    refreshToken: string,
    reason: string = 'logout',
  ): Promise<boolean> {
    const refreshTokenHash = this.hashToken(refreshToken);
    const result = await this.prisma.refreshToken.updateMany({
      where: { tokenHash: refreshTokenHash, isRevoked: false },
      data: {
        isRevoked: true,
        revokedAt: new Date(),
        revokedReason: reason,
      },
    });
    return result.count > 0;
  }

  async revokeAllUserTokens(
    userId: number,
    reason: string = 'logout_all',
  ): Promise<number> {
    const result = await this.prisma.refreshToken.updateMany({
      where: { userId, isRevoked: false },
      data: {
        isRevoked: true,
        revokedAt: new Date(),
        revokedReason: reason,
      },
    });
    this.logger.log(
      `Revoked ${result.count} tokens for user: ${userId}, reason: ${reason}`,
    );
    return result.count;
  }

  async blacklistAccessToken(
    accessToken: string,
    userId: number,
    reason: string = 'logout',
  ): Promise<void> {
    try {
      const decoded = this.jwtService.decode(accessToken) as {
        exp: number;
      } | null;
      if (!decoded?.exp) return;

      await this.prisma.tokenBlacklist.create({
        data: {
          tokenHash: this.hashToken(accessToken),
          userId,
          reason,
          expiresAt: new Date(decoded.exp * 1000),
        },
      });
      this.logger.log(`Blacklisted access token for user: ${userId}`);
    } catch (error) {
      this.logger.error('Failed to blacklist access token', error as Error);
    }
  }

  async isTokenBlacklisted(accessToken: string): Promise<boolean> {
    const blacklisted = await this.prisma.tokenBlacklist.findUnique({
      where: { tokenHash: this.hashToken(accessToken) },
    });
    return !!blacklisted;
  }

  async getUserActiveSessions(userId: number) {
    return this.prisma.refreshToken.findMany({
      where: {
        userId,
        isRevoked: false,
        expiresAt: { gt: new Date() },
      },
      select: {
        id: true,
        deviceInfo: true,
        ipAddress: true,
        userAgent: true,
        createdAt: true,
        lastUsedAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async revokeSession(
    sessionId: number,
    userId: number,
    reason: string = 'user_revoke',
  ): Promise<boolean> {
    const result = await this.prisma.refreshToken.updateMany({
      where: { id: sessionId, userId, isRevoked: false },
      data: {
        isRevoked: true,
        revokedAt: new Date(),
        revokedReason: reason,
      },
    });
    return result.count > 0;
  }

  async cleanupExpiredTokens(): Promise<{
    refreshTokens: number;
    blacklist: number;
  }> {
    const now = new Date();
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const refreshResult = await this.prisma.refreshToken.deleteMany({
      where: {
        OR: [
          { expiresAt: { lt: now }, isRevoked: false },
          { revokedAt: { lt: thirtyDaysAgo } },
        ],
      },
    });

    const blacklistResult = await this.prisma.tokenBlacklist.deleteMany({
      where: { expiresAt: { lt: now } },
    });

    this.logger.log(
      `Cleaned up ${refreshResult.count} refresh tokens, ${blacklistResult.count} blacklist entries`,
    );

    return {
      refreshTokens: refreshResult.count,
      blacklist: blacklistResult.count,
    };
  }
}
