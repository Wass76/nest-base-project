import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class LogoutDto {
  @ApiPropertyOptional({
    description:
      'Refresh token to revoke. If omitted, only the access token is blacklisted (when INSTANT_SESSION_REVOKE=true).',
  })
  @IsOptional()
  @IsString()
  refreshToken?: string;
}
