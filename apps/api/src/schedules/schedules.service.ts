import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { AssignExerciseDto } from './dto/assign-exercise.dto.js';
import { BatchAssignExercisesDto } from './dto/batch-assign-exercises.dto.js';
import { UpdateAssignedExerciseDto } from './dto/update-assigned-exercise.dto.js';
import { UpdateDayDto } from './dto/update-day.dto.js';
import { ReorderDayExercisesDto } from './dto/reorder-day-exercises.dto.js';
import { CreateScheduleDto } from './dto/create-schedule.dto.js';
import { UpdateScheduleDto } from './dto/update-schedule.dto.js';
import type {
  WorkoutScheduleDto,
  WorkoutDayDto,
  TodayWorkoutDto,
  WorkoutDayExerciseDto,
  WorkoutSessionDto,
} from '@liftup/types';

const DAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

@Injectable()
export class SchedulesService {
  private readonly logger = new Logger(SchedulesService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Order days starting from Monday (1) to Sunday (0)
   */
  private sortDaysMonToSun<T extends { dayOfWeek: number }>(days: T[]): T[] {
    return [...days].sort((a, b) => {
      const aOrder = a.dayOfWeek === 0 ? 7 : a.dayOfWeek;
      const bOrder = b.dayOfWeek === 0 ? 7 : b.dayOfWeek;
      return aOrder - bOrder;
    });
  }

  /**
   * Format Prisma WorkoutSchedule into typed DTO
   */
  private formatScheduleDto(schedule: any): WorkoutScheduleDto {
    const sortedDays = this.sortDaysMonToSun(schedule.days || []);
    return {
      id: schedule.id,
      userId: schedule.userId,
      name: schedule.name,
      description: schedule.description,
      isActive: schedule.isActive,
      createdAt: schedule.createdAt.toISOString(),
      updatedAt: schedule.updatedAt.toISOString(),
      days: sortedDays.map((d: any) => this.formatDayDto(d)),
    };
  }

  private formatDayDto(day: any): WorkoutDayDto {
    const sortedExercises = [...(day.exercises || [])].sort(
      (a: any, b: any) => a.orderIndex - b.orderIndex,
    );

    return {
      id: day.id,
      scheduleId: day.scheduleId,
      name: day.name,
      dayOfWeek: day.dayOfWeek,
      isRestDay: day.isRestDay,
      description: day.description,
      createdAt: day.createdAt.toISOString(),
      updatedAt: day.updatedAt.toISOString(),
      exercises: sortedExercises.map((e: any): WorkoutDayExerciseDto => ({
        id: e.id,
        workoutDayId: e.workoutDayId,
        exerciseId: e.exerciseId,
        targetSets: e.targetSets,
        targetRepsMin: e.targetRepsMin,
        targetRepsMax: e.targetRepsMax,
        targetDurationSeconds: e.targetDurationSeconds ?? null,
        orderIndex: e.orderIndex,
        note: e.note,
        createdAt: e.createdAt.toISOString(),
        updatedAt: e.updatedAt.toISOString(),
        exercise: e.exercise
          ? {
              id: e.exercise.id,
              name: e.exercise.name,
              category: e.exercise.category,
              description: e.exercise.description,
              instructions: e.exercise.instructions,
              defaultSets: e.exercise.defaultSets,
              defaultRepsMin: e.exercise.defaultRepsMin,
              defaultRepsMax: e.exercise.defaultRepsMax,
              trackingType: e.exercise.trackingType ?? 'REPS',
              defaultDurationSeconds: e.exercise.defaultDurationSeconds ?? null,
              orderIndex: e.exercise.orderIndex,
              isActive: e.exercise.isActive,
              createdAt: e.exercise.createdAt.toISOString(),
              updatedAt: e.exercise.updatedAt.toISOString(),
            }
          : undefined,
      })),
    };
  }

  private readonly scheduleInclude = {
    days: {
      include: {
        exercises: {
          include: {
            exercise: true,
          },
        },
      },
    },
  } as const;

  /**
   * List all non-deleted workout schedule groups for user, seeding default if none exist
   */
  async getAllSchedules(userId: string): Promise<WorkoutScheduleDto[]> {
    let schedules = await this.prisma.workoutSchedule.findMany({
      where: { userId, deletedAt: null },
      include: this.scheduleInclude,
      orderBy: [{ isActive: 'desc' }, { createdAt: 'asc' }],
    });

    if (schedules.length === 0) {
      const seeded = await this.seedDefaultWeeklySchedule(userId);
      return [this.formatScheduleDto(seeded)];
    }

    // Ensure at least one schedule is active
    if (!schedules.some((s) => s.isActive)) {
      const activated = await this.prisma.workoutSchedule.update({
        where: { id: schedules[0].id },
        data: { isActive: true },
        include: this.scheduleInclude,
      });
      schedules = [activated, ...schedules.slice(1)];
    }

    return schedules.map((s) => this.formatScheduleDto(s));
  }

  /**
   * Get active schedule for user, activating an existing one or seeding default if none exists
   */
  async getActiveSchedule(userId: string): Promise<WorkoutScheduleDto> {
    let schedule = await this.prisma.workoutSchedule.findFirst({
      where: { userId, isActive: true, deletedAt: null },
      include: this.scheduleInclude,
    });

    if (!schedule) {
      const fallback = await this.prisma.workoutSchedule.findFirst({
        where: { userId, deletedAt: null },
        orderBy: { createdAt: 'asc' },
      });

      if (fallback) {
        schedule = await this.prisma.workoutSchedule.update({
          where: { id: fallback.id },
          data: { isActive: true },
          include: this.scheduleInclude,
        });
      } else {
        schedule = await this.seedDefaultWeeklySchedule(userId);
      }
    }

    return this.formatScheduleDto(schedule);
  }

  /**
   * Create a new workout schedule group (blank 7-day template or cloned from an existing group)
   */
  async createSchedule(
    userId: string,
    dto: CreateScheduleDto,
  ): Promise<WorkoutScheduleDto> {
    const trimmedName = dto.name?.trim();
    if (!trimmedName) {
      throw new BadRequestException('Schedule group name cannot be empty');
    }

    let sourceSchedule: any = null;
    if (dto.cloneFromScheduleId) {
      sourceSchedule = await this.prisma.workoutSchedule.findFirst({
        where: {
          id: dto.cloneFromScheduleId,
          userId,
          deletedAt: null,
        },
        include: {
          days: {
            include: {
              exercises: {
                orderBy: { orderIndex: 'asc' },
              },
            },
          },
        },
      });

      if (!sourceSchedule) {
        throw new NotFoundException(
          `Source schedule group #${dto.cloneFromScheduleId} not found`,
        );
      }
    }

    const existingCount = await this.prisma.workoutSchedule.count({
      where: { userId, deletedAt: null },
    });
    const shouldBeActive = Boolean(dto.setAsActive) || existingCount === 0;

    const INITIAL_DAYS = [
      { dayOfWeek: 1, name: 'Monday', isRestDay: false, description: null },
      { dayOfWeek: 2, name: 'Tuesday', isRestDay: false, description: null },
      { dayOfWeek: 3, name: 'Wednesday', isRestDay: false, description: null },
      { dayOfWeek: 4, name: 'Thursday', isRestDay: false, description: null },
      { dayOfWeek: 5, name: 'Friday', isRestDay: false, description: null },
      { dayOfWeek: 6, name: 'Saturday', isRestDay: false, description: null },
      { dayOfWeek: 0, name: 'Sunday', isRestDay: true, description: null },
    ];

    const daysCreateInput = sourceSchedule
      ? sourceSchedule.days.map((day: any) => ({
          dayOfWeek: day.dayOfWeek,
          name: day.name,
          isRestDay: day.isRestDay,
          description: day.description,
          exercises: {
            create: (day.exercises || []).map((ex: any) => ({
              exerciseId: ex.exerciseId,
              targetSets: ex.targetSets,
              targetRepsMin: ex.targetRepsMin,
              targetRepsMax: ex.targetRepsMax,
              targetDurationSeconds: ex.targetDurationSeconds ?? null,
              orderIndex: ex.orderIndex,
              note: ex.note,
            })),
          },
        }))
      : INITIAL_DAYS;

    const created = await this.prisma.$transaction(async (tx) => {
      if (shouldBeActive) {
        await tx.workoutSchedule.updateMany({
          where: { userId, isActive: true, deletedAt: null },
          data: { isActive: false },
        });
      }

      return tx.workoutSchedule.create({
        data: {
          userId,
          name: trimmedName,
          description: dto.description?.trim() || null,
          isActive: shouldBeActive,
          days: {
            create: daysCreateInput,
          },
        },
        include: this.scheduleInclude,
      });
    });

    return this.formatScheduleDto(created);
  }

  /**
   * Update schedule group metadata (name, description)
   */
  async updateSchedule(
    userId: string,
    scheduleId: string,
    dto: UpdateScheduleDto,
  ): Promise<WorkoutScheduleDto> {
    const schedule = await this.prisma.workoutSchedule.findFirst({
      where: { id: scheduleId, deletedAt: null },
    });

    if (!schedule) {
      throw new NotFoundException(`Workout schedule #${scheduleId} not found`);
    }

    if (schedule.userId !== userId) {
      throw new ForbiddenException(
        'You do not have permission to modify this schedule',
      );
    }

    if (dto.name !== undefined && !dto.name.trim()) {
      throw new BadRequestException('Schedule group name cannot be empty');
    }

    const updated = await this.prisma.workoutSchedule.update({
      where: { id: scheduleId },
      data: {
        name: dto.name !== undefined ? dto.name.trim() : undefined,
        description:
          dto.description !== undefined
            ? dto.description?.trim() || null
            : undefined,
      },
      include: this.scheduleInclude,
    });

    return this.formatScheduleDto(updated);
  }

  /**
   * Set a schedule group as the user's active schedule
   */
  async activateSchedule(
    userId: string,
    scheduleId: string,
  ): Promise<WorkoutScheduleDto> {
    const schedule = await this.prisma.workoutSchedule.findFirst({
      where: { id: scheduleId, deletedAt: null },
    });

    if (!schedule) {
      throw new NotFoundException(`Workout schedule #${scheduleId} not found`);
    }

    if (schedule.userId !== userId) {
      throw new ForbiddenException(
        'You do not have permission to activate this schedule',
      );
    }

    const activated = await this.prisma.$transaction(async (tx) => {
      await tx.workoutSchedule.updateMany({
        where: { userId, isActive: true, deletedAt: null },
        data: { isActive: false },
      });

      return tx.workoutSchedule.update({
        where: { id: scheduleId },
        data: { isActive: true },
        include: this.scheduleInclude,
      });
    });

    return this.formatScheduleDto(activated);
  }

  /**
   * Soft-delete a schedule group (prevent deleting the last remaining group)
   */
  async deleteSchedule(
    userId: string,
    scheduleId: string,
  ): Promise<{ success: boolean; message: string; activeScheduleId: string }> {
    const schedule = await this.prisma.workoutSchedule.findFirst({
      where: { id: scheduleId, deletedAt: null },
    });

    if (!schedule) {
      throw new NotFoundException(`Workout schedule #${scheduleId} not found`);
    }

    if (schedule.userId !== userId) {
      throw new ForbiddenException(
        'You do not have permission to delete this schedule',
      );
    }

    const otherSchedules = await this.prisma.workoutSchedule.findMany({
      where: { userId, deletedAt: null, id: { not: scheduleId } },
      orderBy: [{ isActive: 'desc' }, { createdAt: 'asc' }],
    });

    if (otherSchedules.length === 0) {
      throw new BadRequestException(
        'Cannot delete your last remaining workout schedule group',
      );
    }

    const nextActiveId = schedule.isActive
      ? otherSchedules[0].id
      : otherSchedules.find((s) => s.isActive)?.id || otherSchedules[0].id;

    await this.prisma.$transaction(async (tx) => {
      await tx.workoutSchedule.update({
        where: { id: scheduleId },
        data: {
          deletedAt: new Date(),
          isActive: false,
        },
      });

      if (schedule.isActive) {
        await tx.workoutSchedule.update({
          where: { id: nextActiveId },
          data: { isActive: true },
        });
      }
    });

    return {
      success: true,
      message: 'Workout schedule group deleted',
      activeScheduleId: nextActiveId,
    };
  }

  /**
   * Initialize a clean 7-day schedule for new users (Monday - Sunday)
   * Users manually configure their workout names, descriptions, and map exercises.
   */
  async seedDefaultWeeklySchedule(userId: string): Promise<any> {
    this.logger.log(
      `Initializing clean weekly workout schedule for new user: ${userId}`,
    );

    const INITIAL_DAYS = [
      { dayOfWeek: 1, name: 'Monday', isRestDay: false, description: null },
      { dayOfWeek: 2, name: 'Tuesday', isRestDay: false, description: null },
      { dayOfWeek: 3, name: 'Wednesday', isRestDay: false, description: null },
      { dayOfWeek: 4, name: 'Thursday', isRestDay: false, description: null },
      { dayOfWeek: 5, name: 'Friday', isRestDay: false, description: null },
      { dayOfWeek: 6, name: 'Saturday', isRestDay: false, description: null },
      { dayOfWeek: 0, name: 'Sunday', isRestDay: true, description: null },
    ];

    // Create schedule and all 7 days in a single query
    return this.prisma.workoutSchedule.create({
      data: {
        userId,
        name: 'Weekly Schedule',
        description: null,
        isActive: true,
        days: {
          create: INITIAL_DAYS,
        },
      },
      include: {
        days: {
          include: {
            exercises: {
              include: {
                exercise: true,
              },
            },
          },
        },
      },
    });
  }

  /**
   * Get Today's Workout & Upcoming Workout details
   */
  async getTodayWorkout(
    userId: string,
    timezone?: string | null,
  ): Promise<TodayWorkoutDto> {
    const now = new Date();
    const startOfToday = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
    );

    const [scheduleDto, completedSessionToday, userTimezone] =
      await Promise.all([
        this.getActiveSchedule(userId),
        this.prisma.workoutSession.findFirst({
          where: {
            userId,
            status: { in: ['COMPLETED', 'SKIPPED', 'REST'] },
            OR: [
              { endedAt: { gte: startOfToday } },
              { startedAt: { gte: startOfToday } },
            ],
          },
          orderBy: { endedAt: 'desc' },
          include: {
            exerciseLogs: {
              orderBy: { order: 'asc' },
              include: {
                exercise: true,
                setLogs: {
                  orderBy: { setNumber: 'asc' },
                },
              },
            },
          },
        }),
        timezone !== undefined
          ? Promise.resolve(timezone)
          : this.prisma.user
              .findUnique({
                where: { id: userId },
                select: { timezone: true },
              })
              .then((u) => u?.timezone ?? null),
      ]);

    let todayDayOfWeek = now.getDay(); // 0 = Sunday, 1 = Monday, ...

    if (userTimezone) {
      try {
        const dayStr = new Intl.DateTimeFormat('en-US', {
          timeZone: userTimezone,
          weekday: 'short',
        }).format(now);
        const dayMap: Record<string, number> = {
          Sun: 0,
          Mon: 1,
          Tue: 2,
          Wed: 3,
          Thu: 4,
          Fri: 5,
          Sat: 6,
        };
        if (dayMap[dayStr] !== undefined) {
          todayDayOfWeek = dayMap[dayStr];
        }
      } catch {
        // Fallback to server local day of week
      }
    }

    const todayDayName = DAY_NAMES[todayDayOfWeek];
    const todayDateFormatted = userTimezone
      ? new Intl.DateTimeFormat('en-US', {
          timeZone: userTimezone,
          weekday: 'long',
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        }).format(now)
      : now.toLocaleDateString('en-US', {
          weekday: 'long',
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        });

    const days = scheduleDto.days || [];
    const todayDay = days.find((d) => d.dayOfWeek === todayDayOfWeek) || null;

    // Find upcoming active workout day in cycle
    let upcomingDay: WorkoutDayDto | null = null;
    for (let offset = 1; offset <= 7; offset++) {
      const nextDayOfWeek = (todayDayOfWeek + offset) % 7;
      const candidate = days.find((d) => d.dayOfWeek === nextDayOfWeek);
      if (
        candidate &&
        !candidate.isRestDay &&
        (candidate.exercises?.length || 0) > 0
      ) {
        upcomingDay = candidate;
        break;
      }
    }

    // If still null (e.g. only rest days or no exercises), pick next scheduled day
    if (!upcomingDay) {
      for (let offset = 1; offset <= 7; offset++) {
        const nextDayOfWeek = (todayDayOfWeek + offset) % 7;
        const candidate = days.find((d) => d.dayOfWeek === nextDayOfWeek);
        if (candidate) {
          upcomingDay = candidate;
          break;
        }
      }
    }

    let completedTodayDto: WorkoutSessionDto | null = null;
    if (completedSessionToday) {
      completedTodayDto = {
        id: completedSessionToday.id,
        userId: completedSessionToday.userId,
        workoutDayId: completedSessionToday.workoutDayId,
        name: completedSessionToday.name,
        status: completedSessionToday.status as any,
        skipReason: completedSessionToday.skipReason,
        note: completedSessionToday.note,
        startedAt: completedSessionToday.startedAt?.toISOString() || null,
        endedAt: completedSessionToday.endedAt?.toISOString() || null,
        durationMinutes: completedSessionToday.durationMinutes,
        exerciseLogs: completedSessionToday.exerciseLogs.map((log: any) => ({
          id: log.id,
          workoutSessionId: log.workoutSessionId,
          exerciseId: log.exerciseId,
          order: log.order,
          note: log.note,
          exercise: log.exercise
            ? {
                id: log.exercise.id,
                name: log.exercise.name,
                category: log.exercise.category,
                description: log.exercise.description,
                instructions: log.exercise.instructions,
                defaultSets: log.exercise.defaultSets,
                defaultRepsMin: log.exercise.defaultRepsMin,
                defaultRepsMax: log.exercise.defaultRepsMax,
                trackingType: log.exercise.trackingType ?? 'REPS',
                defaultDurationSeconds:
                  log.exercise.defaultDurationSeconds ?? null,
                orderIndex: log.exercise.orderIndex,
                isActive: log.exercise.isActive,
                createdAt: log.exercise.createdAt.toISOString(),
                updatedAt: log.exercise.updatedAt.toISOString(),
              }
            : undefined,
          setLogs: (log.setLogs || [])
            .sort((a: any, b: any) => {
              if (a.type === 'WARMUP' && b.type !== 'WARMUP') return -1;
              if (a.type !== 'WARMUP' && b.type === 'WARMUP') return 1;
              return a.setNumber - b.setNumber;
            })
            .map((s: any) => ({
              id: s.id,
              exerciseLogId: s.exerciseLogId,
              type: s.type as any,
              setNumber: s.setNumber,
              reps: s.reps,
              weight: s.weight !== null ? Number(s.weight) : null,
              rpe: s.rpe !== null ? Number(s.rpe) : null,
              completed: s.completed,
              note: s.note,
              createdAt: s.createdAt.toISOString(),
              updatedAt: s.updatedAt.toISOString(),
            })),
          createdAt: log.createdAt.toISOString(),
          updatedAt: log.updatedAt.toISOString(),
        })),
        createdAt: completedSessionToday.createdAt.toISOString(),
        updatedAt: completedSessionToday.updatedAt.toISOString(),
      };
    }

    const availableWorkouts = days.filter((d) => !d.isRestDay);

    return {
      todayDayOfWeek,
      todayDayName,
      todayDateFormatted,
      today: todayDay,
      upcoming: upcomingDay,
      availableWorkouts,
      scheduleId: scheduleDto.id,
      scheduleName: scheduleDto.name,
      completedToday: completedTodayDto,
    };
  }

  /**
   * Update WorkoutDay details (name, isRestDay, description)
   */
  async updateDay(
    userId: string,
    dayId: string,
    dto: UpdateDayDto,
  ): Promise<WorkoutDayDto> {
    const day = await this.prisma.workoutDay.findUnique({
      where: { id: dayId },
      include: { schedule: true },
    });

    if (!day) {
      throw new NotFoundException(`Workout day #${dayId} not found`);
    }

    if (day.schedule.userId !== userId) {
      throw new ForbiddenException(
        'You do not have permission to modify this schedule',
      );
    }

    const updated = await this.prisma.workoutDay.update({
      where: { id: dayId },
      data: {
        name: dto.name !== undefined ? dto.name.trim() : undefined,
        isRestDay: dto.isRestDay !== undefined ? dto.isRestDay : undefined,
        description:
          dto.description !== undefined ? dto.description : undefined,
      },
      include: {
        exercises: {
          include: {
            exercise: true,
          },
        },
      },
    });

    return this.formatDayDto(updated);
  }

  /**
   * Assign an exercise to a workout day
   */
  async assignExercise(
    userId: string,
    dayId: string,
    dto: AssignExerciseDto,
  ): Promise<WorkoutDayExerciseDto> {
    const day = await this.prisma.workoutDay.findUnique({
      where: { id: dayId },
      include: { schedule: true, exercises: true },
    });

    if (!day) {
      throw new NotFoundException(`Workout day #${dayId} not found`);
    }

    if (day.schedule.userId !== userId) {
      throw new ForbiddenException(
        'You do not have permission to modify this schedule',
      );
    }

    const exercise = await this.prisma.exercise.findUnique({
      where: { id: dto.exerciseId },
    });

    if (!exercise) {
      throw new NotFoundException(
        `Exercise #${dto.exerciseId} not found in catalog`,
      );
    }

    // Determine orderIndex
    let nextOrder = dto.orderIndex;
    if (nextOrder === undefined || nextOrder === null) {
      const maxOrder = day.exercises.reduce(
        (max, e) => Math.max(max, e.orderIndex),
        0,
      );
      nextOrder = maxOrder + 1;
    }

    // Auto toggle off rest day if adding exercise to a rest day
    if (day.isRestDay) {
      await this.prisma.workoutDay.update({
        where: { id: dayId },
        data: { isRestDay: false },
      });
    }

    const assigned = await this.prisma.workoutDayExercise.create({
      data: {
        workoutDayId: dayId,
        exerciseId: dto.exerciseId,
        targetSets: dto.targetSets ?? exercise.defaultSets ?? 3,
        targetRepsMin: dto.targetRepsMin ?? exercise.defaultRepsMin ?? 8,
        targetRepsMax: dto.targetRepsMax ?? exercise.defaultRepsMax ?? 12,
        targetDurationSeconds:
          dto.targetDurationSeconds ?? exercise.defaultDurationSeconds ?? null,
        orderIndex: nextOrder,
        note: dto.note?.trim() || null,
      },
      include: {
        exercise: true,
      },
    });

    return {
      id: assigned.id,
      workoutDayId: assigned.workoutDayId,
      exerciseId: assigned.exerciseId,
      targetSets: assigned.targetSets,
      targetRepsMin: assigned.targetRepsMin,
      targetRepsMax: assigned.targetRepsMax,
      targetDurationSeconds: assigned.targetDurationSeconds ?? null,
      orderIndex: assigned.orderIndex,
      note: assigned.note,
      createdAt: assigned.createdAt.toISOString(),
      updatedAt: assigned.updatedAt.toISOString(),
      exercise: {
        id: assigned.exercise.id,
        name: assigned.exercise.name,
        category: assigned.exercise.category,
        description: assigned.exercise.description,
        instructions: assigned.exercise.instructions,
        defaultSets: assigned.exercise.defaultSets,
        defaultRepsMin: assigned.exercise.defaultRepsMin,
        defaultRepsMax: assigned.exercise.defaultRepsMax,
        trackingType: assigned.exercise.trackingType ?? 'REPS',
        defaultDurationSeconds:
          assigned.exercise.defaultDurationSeconds ?? null,
        orderIndex: assigned.exercise.orderIndex,
        isActive: assigned.exercise.isActive,
        createdAt: assigned.exercise.createdAt.toISOString(),
        updatedAt: assigned.exercise.updatedAt.toISOString(),
      },
    };
  }

  /**
   * Batch assign multiple exercises to a workout day
   */
  async batchAssignExercises(
    userId: string,
    dayId: string,
    dto: BatchAssignExercisesDto,
  ): Promise<WorkoutDayExerciseDto[]> {
    const day = await this.prisma.workoutDay.findUnique({
      where: { id: dayId },
      include: { schedule: true, exercises: true },
    });

    if (!day) {
      throw new NotFoundException(`Workout day #${dayId} not found`);
    }

    if (day.schedule.userId !== userId) {
      throw new ForbiddenException(
        'You do not have permission to modify this schedule',
      );
    }

    if (day.isRestDay && dto.exercises.length > 0) {
      await this.prisma.workoutDay.update({
        where: { id: dayId },
        data: { isRestDay: false },
      });
    }

    let currentMaxOrder = day.exercises.reduce(
      (max, e) => Math.max(max, e.orderIndex),
      0,
    );
    const results: WorkoutDayExerciseDto[] = [];

    for (const item of dto.exercises) {
      const exercise = await this.prisma.exercise.findUnique({
        where: { id: item.exerciseId },
      });

      if (!exercise) continue;

      currentMaxOrder += 1;
      const assigned = await this.prisma.workoutDayExercise.create({
        data: {
          workoutDayId: dayId,
          exerciseId: item.exerciseId,
          targetSets: item.targetSets ?? exercise.defaultSets ?? 3,
          targetRepsMin: item.targetRepsMin ?? exercise.defaultRepsMin ?? 8,
          targetRepsMax: item.targetRepsMax ?? exercise.defaultRepsMax ?? 12,
          targetDurationSeconds:
            item.targetDurationSeconds ??
            exercise.defaultDurationSeconds ??
            null,
          orderIndex: item.orderIndex ?? currentMaxOrder,
          note: item.note?.trim() || null,
        },
        include: {
          exercise: true,
        },
      });

      results.push({
        id: assigned.id,
        workoutDayId: assigned.workoutDayId,
        exerciseId: assigned.exerciseId,
        targetSets: assigned.targetSets,
        targetRepsMin: assigned.targetRepsMin,
        targetRepsMax: assigned.targetRepsMax,
        orderIndex: assigned.orderIndex,
        note: assigned.note,
        createdAt: assigned.createdAt.toISOString(),
        updatedAt: assigned.updatedAt.toISOString(),
        exercise: {
          id: assigned.exercise.id,
          name: assigned.exercise.name,
          category: assigned.exercise.category,
          description: assigned.exercise.description,
          instructions: assigned.exercise.instructions,
          defaultSets: assigned.exercise.defaultSets,
          defaultRepsMin: assigned.exercise.defaultRepsMin,
          defaultRepsMax: assigned.exercise.defaultRepsMax,
          orderIndex: assigned.exercise.orderIndex,
          isActive: assigned.exercise.isActive,
          createdAt: assigned.exercise.createdAt.toISOString(),
          updatedAt: assigned.exercise.updatedAt.toISOString(),
        },
      });
    }

    return results;
  }

  /**
   * Update an assigned exercise (target sets, reps min/max, note, order)
   */
  async updateAssignedExercise(
    userId: string,
    assignedId: string,
    dto: UpdateAssignedExerciseDto,
  ): Promise<WorkoutDayExerciseDto> {
    const assigned = await this.prisma.workoutDayExercise.findUnique({
      where: { id: assignedId },
      include: {
        workoutDay: {
          include: { schedule: true },
        },
        exercise: true,
      },
    });

    if (!assigned) {
      throw new NotFoundException(`Assigned exercise #${assignedId} not found`);
    }

    if (assigned.workoutDay.schedule.userId !== userId) {
      throw new ForbiddenException(
        'You do not have permission to modify this schedule',
      );
    }

    const updated = await this.prisma.workoutDayExercise.update({
      where: { id: assignedId },
      data: {
        targetSets: dto.targetSets !== undefined ? dto.targetSets : undefined,
        targetRepsMin:
          dto.targetRepsMin !== undefined ? dto.targetRepsMin : undefined,
        targetRepsMax:
          dto.targetRepsMax !== undefined ? dto.targetRepsMax : undefined,
        targetDurationSeconds:
          dto.targetDurationSeconds !== undefined
            ? dto.targetDurationSeconds
            : undefined,
        orderIndex: dto.orderIndex !== undefined ? dto.orderIndex : undefined,
        note: dto.note !== undefined ? dto.note : undefined,
      },
      include: {
        exercise: true,
      },
    });

    return {
      id: updated.id,
      workoutDayId: updated.workoutDayId,
      exerciseId: updated.exerciseId,
      targetSets: updated.targetSets,
      targetRepsMin: updated.targetRepsMin,
      targetRepsMax: updated.targetRepsMax,
      targetDurationSeconds: updated.targetDurationSeconds ?? null,
      orderIndex: updated.orderIndex,
      note: updated.note,
      createdAt: updated.createdAt.toISOString(),
      updatedAt: updated.updatedAt.toISOString(),
      exercise: {
        id: updated.exercise.id,
        name: updated.exercise.name,
        category: updated.exercise.category,
        description: updated.exercise.description,
        instructions: updated.exercise.instructions,
        defaultSets: updated.exercise.defaultSets,
        defaultRepsMin: updated.exercise.defaultRepsMin,
        defaultRepsMax: updated.exercise.defaultRepsMax,
        trackingType: updated.exercise.trackingType ?? 'REPS',
        defaultDurationSeconds: updated.exercise.defaultDurationSeconds ?? null,
        orderIndex: updated.exercise.orderIndex,
        isActive: updated.exercise.isActive,
        createdAt: updated.exercise.createdAt.toISOString(),
        updatedAt: updated.exercise.updatedAt.toISOString(),
      },
    };
  }

  /**
   * Remove an assigned exercise from a day
   */
  async removeAssignedExercise(
    userId: string,
    assignedId: string,
  ): Promise<{ success: boolean; message: string }> {
    const assigned = await this.prisma.workoutDayExercise.findUnique({
      where: { id: assignedId },
      include: {
        workoutDay: {
          include: { schedule: true },
        },
      },
    });

    if (!assigned) {
      throw new NotFoundException(`Assigned exercise #${assignedId} not found`);
    }

    if (assigned.workoutDay.schedule.userId !== userId) {
      throw new ForbiddenException(
        'You do not have permission to modify this schedule',
      );
    }

    await this.prisma.workoutDayExercise.delete({
      where: { id: assignedId },
    });

    return {
      success: true,
      message: 'Exercise removed from workout day successfully',
    };
  }

  /**
   * Reorder exercises within a day
   */
  async reorderDayExercises(
    userId: string,
    dayId: string,
    dto: ReorderDayExercisesDto,
  ): Promise<{ success: boolean; updatedCount: number }> {
    const day = await this.prisma.workoutDay.findUnique({
      where: { id: dayId },
      include: { schedule: true },
    });

    if (!day) {
      throw new NotFoundException(`Workout day #${dayId} not found`);
    }

    if (day.schedule.userId !== userId) {
      throw new ForbiddenException(
        'You do not have permission to modify this schedule',
      );
    }

    const updates = dto.items.map((item) =>
      this.prisma.workoutDayExercise.update({
        where: { id: item.id },
        data: { orderIndex: item.orderIndex },
      }),
    );

    await this.prisma.$transaction(updates);

    return {
      success: true,
      updatedCount: dto.items.length,
    };
  }

  /**
   * Reset user's active schedule back to default 7-day split
   */
  async resetToDefault(userId: string): Promise<WorkoutScheduleDto> {
    await this.prisma.workoutSchedule.updateMany({
      where: { userId, isActive: true, deletedAt: null },
      data: { deletedAt: new Date(), isActive: false },
    });

    const newSchedule = await this.seedDefaultWeeklySchedule(userId);
    return this.formatScheduleDto(newSchedule);
  }
}
