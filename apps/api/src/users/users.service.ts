import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { UpdateProfileDto } from './dto/update-profile.dto.js';
import type { UserProfile } from '@liftup/types';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async getProfile(userId: string): Promise<UserProfile> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundException('User profile not found');
    }

    return this.mapToUserProfile(user);
  }

  async updateProfile(
    userId: string,
    dto: UpdateProfileDto,
  ): Promise<UserProfile> {
    const user = await this.prisma.user.update({
      where: { id: userId },
      data: {
        ...(dto.name !== undefined && { name: dto.name.trim() || null }),
        ...(dto.avatar !== undefined && { avatar: dto.avatar.trim() || null }),
        ...(dto.timezone !== undefined && {
          timezone: dto.timezone.trim() || null,
        }),
      },
    });

    return this.mapToUserProfile(user);
  }

  async deleteAccount(
    userId: string,
  ): Promise<{ success: boolean; message: string }> {
    const existing = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true },
    });

    if (!existing) {
      throw new NotFoundException('User account not found');
    }

    await this.prisma.$transaction(async (tx) => {
      // Remove sessions and schedules first so custom exercises with Restrict FKs delete cleanly
      await tx.workoutSession.deleteMany({ where: { userId } });
      await tx.workoutSchedule.deleteMany({ where: { userId } });
      await tx.exercise.deleteMany({ where: { userId } });
      await tx.user.delete({ where: { id: userId } });
    });

    return {
      success: true,
      message: 'Account and all associated data have been permanently deleted.',
    };
  }

  private mapToUserProfile(user: {
    id: string;
    email: string;
    name: string | null;
    avatar: string | null;
    timezone: string | null;
    role: 'USER' | 'ADMIN';
    createdAt: Date;
    updatedAt: Date;
  }): UserProfile {
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      avatar: user.avatar,
      timezone: user.timezone,
      role: user.role,
      createdAt: user.createdAt.toISOString(),
      updatedAt: user.updatedAt.toISOString(),
    };
  }
}
