import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UserResponseDto } from './dto/user-response.dto';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { EntityNotFoundException } from '../common/exceptions/not-found.exception';
import { EntityConflictException } from '../common/exceptions/conflict.exception';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async findById(id: number): Promise<UserResponseDto | null> {
    const user = await this.prisma.user.findFirst({
      where: { id, isDeleted: false },
      include: { role: true },
    });
    if (!user) return null;
    return this.toResponse(user);
  }

  async findByEmail(email: string) {
    return this.prisma.user.findFirst({
      where: { email: email.toLowerCase(), isDeleted: false },
      include: { role: true },
    });
  }

  async create(dto: CreateUserDto, hashedPassword: string) {
    const existing = await this.findByEmail(dto.email);
    if (existing) {
      throw new EntityConflictException('User', 'email', dto.email);
    }
    const user = await this.prisma.user.create({
      data: {
        firstName: dto.firstName,
        lastName: dto.lastName,
        email: dto.email.toLowerCase(),
        password: hashedPassword,
        roleId: dto.roleId ?? undefined,
        isActive: true,
      },
      include: { role: true },
    });
    return this.toResponse(user);
  }

  async update(id: number, dto: UpdateUserDto): Promise<UserResponseDto> {
    const user = await this.prisma.user.findFirst({
      where: { id, isDeleted: false },
    });
    if (!user) throw new EntityNotFoundException('User', String(id));
    const updated = await this.prisma.user.update({
      where: { id },
      data: {
        firstName: dto.firstName,
        lastName: dto.lastName,
        isActive: dto.isActive,
      },
      include: { role: true },
    });
    return this.toResponse(updated);
  }

  async findAllAdmin(limit = 10, skip = 0) {
    const [users, total] = await Promise.all([
      this.prisma.user.findMany({
        where: { isDeleted: false },
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: { role: true },
      }),
      this.prisma.user.count({ where: { isDeleted: false } }),
    ]);
    return {
      data: users.map((u) => this.toResponse(u)),
      total,
      limit,
      skip,
    };
  }

  async findByIdWithStats(id: number) {
    const user = await this.prisma.user.findFirst({
      where: { id, isDeleted: false },
      include: { role: true },
    });
    if (!user) return null;
    return this.toResponse(user);
  }

  toResponse(user: {
    id: number;
    firstName: string;
    lastName: string;
    email: string;
    roleId: string | null;
    role: { id: string; name: string } | null;
    isActive: boolean;
    createdAt: Date;
    updatedAt: Date;
  }) {
    const dto = new UserResponseDto();
    dto.id = user.id;
    dto.firstName = user.firstName;
    dto.lastName = user.lastName;
    dto.email = user.email;
    dto.roleId = user.roleId;
    dto.role = user.role ? { id: user.role.id, name: user.role.name } : null;
    dto.isActive = user.isActive;
    dto.createdAt = user.createdAt;
    dto.updatedAt = user.updatedAt;
    return dto;
  }
}
