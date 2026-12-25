import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { StartSessionDto } from './dto/start-session.dto.js';
import { UpdateSessionDto } from './dto/update-session.dto.js';
import { CompleteSessionDto } from './dto/complete-session.dto.js';
import { AddExerciseLogDto } from './dto/add-exercise-log.dto.js';
import { CreateSetLogDto } from './dto/create-set-log.dto.js';
import { UpdateSetLogDto } from './dto/update-set-log.dto.js';
import { SkipSessionDto } from './dto/skip-session.dto.js';
import { LogRestDto } from './dto/log-rest.dto.js';
import { QueryHistoryDto } from './dto/query-history.dto.js';
import { UpsertCalendarEntryDto } from './dto/upsert-calendar-entry.dto.js';
import { WorkoutSessionStatus, SetType } from '@prisma/client';
import type {
  WorkoutSessionDto,
  ExerciseLogDto,
  SetLogDto,
  PreviousExercisePerformanceDto,
  ExerciseHistoryItemDto,
  WorkoutHistoryResponseDto,
  CalendarMonthResponseDto,
  CalendarDayEntryDto,
  CalendarDayStatus,
  CalendarExerciseStatusDto,
  CalendarScheduledDayDto,
} from '@liftup/types';

@Injectable()
export class SessionsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Get currently active IN_PROGRESS workout session for user (if one exists)
   */
  async getActiveSession(userId: string): Promise<WorkoutSessionDto | null> {
    const session = await this.prisma.workoutSession.findFirst({
      where: {
        userId,
        status: WorkoutSessionStatus.IN_PROGRESS,
      },
      orderBy: { startedAt: 'desc' },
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
    });

    if (!session) return null;
    return this.formatSession(session);
  }

  /**
   * Start a new workout session (from scheduled day routine or standalone)
   */
  async startSession(
    userId: string,
    dto: StartSessionDto,
  ): Promise<WorkoutSessionDto> {
    return this.prisma.$transaction(
      async (tx) => {
        // Check if user already has an active IN_PROGRESS session within transaction
        const existingActive = await tx.workoutSession.findFirst({
          where: {
            userId,
            status: WorkoutSessionStatus.IN_PROGRESS,
          },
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
        });

        if (existingActive) {
          return this.formatSession(existingActive);
        }

        let sessionName = dto.name?.trim() || 'Custom Workout';
        const exerciseLogsData: any[] = [];

        if (dto.workoutDayId) {
          const workoutDay = await tx.workoutDay.findUnique({
            where: { id: dto.workoutDayId },
            include: {
              exercises: {
                orderBy: { orderIndex: 'asc' },
                include: { exercise: true },
              },
            },
          });

          if (workoutDay) {
            if (!dto.name) {
              sessionName = workoutDay.name || 'Workout Session';
            }

            // Pre-populate exercise logs from routine
            workoutDay.exercises.forEach((assignedEx, exIdx) => {
              const targetSetsCount = assignedEx.targetSets || 3;
              const isTimeBased = assignedEx.exercise?.trackingType === 'TIME';
              const targetReps = assignedEx.targetRepsMin || 10;
              const targetDuration =
                assignedEx.targetDurationSeconds ??
                assignedEx.exercise?.defaultDurationSeconds ??
                60;
              const setLogsData: any[] = [];

              // 1 optional warmup set + working sets
              for (let s = 1; s <= targetSetsCount; s++) {
                setLogsData.push({
                  type: SetType.WORKING,
                  setNumber: s,
                  reps: isTimeBased ? null : targetReps,
                  durationSeconds: isTimeBased ? targetDuration : null,
                  weight: null,
                  completed: false,
                  note: null,
                });
              }

              exerciseLogsData.push({
                exerciseId: assignedEx.exerciseId,
                order: exIdx + 1,
                note: assignedEx.note || null,
                setLogs: {
                  create: setLogsData,
                },
              });
            });
          }
        }

        const created = await tx.workoutSession.create({
          data: {
            userId,
            workoutDayId: dto.workoutDayId || null,
            name: sessionName,
            note: dto.note || null,
            status: WorkoutSessionStatus.IN_PROGRESS,
            startedAt: new Date(),
            exerciseLogs: {
              create: exerciseLogsData,
            },
          },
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
        });

        return this.formatSession(created);
      },
      {
        maxWait: 5000,
        timeout: 15000,
      },
    );
  }

  /**
   * Get single session by ID
   */
  async getSessionById(userId: string, id: string): Promise<WorkoutSessionDto> {
    const session = await this.prisma.workoutSession.findUnique({
      where: { id },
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
    });

    if (!session || session.userId !== userId) {
      throw new NotFoundException('Workout session not found');
    }

    return this.formatSession(session);
  }

  /**
   * List paginated workout history for current user with status and search filtering (Phase 7)
   */
  async getHistory(
    userId: string,
    query?: QueryHistoryDto,
  ): Promise<WorkoutHistoryResponseDto> {
    const pageNumber = Math.max(1, query?.page || 1);
    const take = Math.min(100, Math.max(1, query?.limit || 20));
    const skip = (pageNumber - 1) * take;

    const statusFilter = (query?.status || 'ALL').toUpperCase();
    const searchFilter = query?.search?.trim();

    // Determine status condition
    let statusWhere: any = {
      in: [
        WorkoutSessionStatus.COMPLETED,
        WorkoutSessionStatus.SKIPPED,
        WorkoutSessionStatus.REST,
      ],
    };

    if (statusFilter === 'COMPLETED') {
      statusWhere = WorkoutSessionStatus.COMPLETED;
    } else if (statusFilter === 'SKIPPED') {
      statusWhere = WorkoutSessionStatus.SKIPPED;
    } else if (statusFilter === 'REST') {
      statusWhere = WorkoutSessionStatus.REST;
    }

    const whereClause: any = {
      userId,
      status: statusWhere,
    };

    if (searchFilter) {
      whereClause.OR = [
        { name: { contains: searchFilter, mode: 'insensitive' } },
        { note: { contains: searchFilter, mode: 'insensitive' } },
        { skipReason: { contains: searchFilter, mode: 'insensitive' } },
        {
          exerciseLogs: {
            some: {
              exercise: {
                name: { contains: searchFilter, mode: 'insensitive' },
              },
            },
          },
        },
      ];
    }

    const [total, sessions, statusCounts, durationAgg, setStatsRows] =
      await Promise.all([
        this.prisma.workoutSession.count({ where: whereClause }),
        this.prisma.workoutSession.findMany({
          where: whereClause,
          orderBy: { startedAt: 'desc' },
          skip,
          take,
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
        this.prisma.workoutSession.groupBy({
          by: ['status'],
          where: {
            userId,
            status: {
              in: [
                WorkoutSessionStatus.COMPLETED,
                WorkoutSessionStatus.SKIPPED,
                WorkoutSessionStatus.REST,
              ],
            },
          },
          _count: { _all: true },
        }),
        this.prisma.workoutSession.aggregate({
          where: {
            userId,
            status: WorkoutSessionStatus.COMPLETED,
            durationMinutes: { gt: 0 },
          },
          _avg: { durationMinutes: true },
        }),
        this.prisma.$queryRaw<
          Array<{ total_sets: bigint; total_volume: number | null }>
        >`
          SELECT
            COUNT(sl.id) AS total_sets,
            COALESCE(SUM(CASE WHEN sl.weight IS NOT NULL AND sl.reps IS NOT NULL THEN sl.weight * sl.reps ELSE 0 END), 0) AS total_volume
          FROM "SetLog" sl
          INNER JOIN "ExerciseLog" el ON el.id = sl."exerciseLogId"
          INNER JOIN "WorkoutSession" ws ON ws.id = el."workoutSessionId"
          WHERE ws."userId" = ${userId}
            AND ws.status = 'COMPLETED'
            AND sl.completed = true
        `,
      ]);

    let completedCount = 0;
    let skippedCount = 0;
    let restCount = 0;
    for (const row of statusCounts) {
      if (row.status === WorkoutSessionStatus.COMPLETED) {
        completedCount = row._count._all;
      } else if (row.status === WorkoutSessionStatus.SKIPPED) {
        skippedCount = row._count._all;
      } else if (row.status === WorkoutSessionStatus.REST) {
        restCount = row._count._all;
      }
    }

    const totalSets = Number(setStatsRows[0]?.total_sets ?? 0);
    const totalVolume = Number(setStatsRows[0]?.total_volume ?? 0);
    const avgDurationMinutes = durationAgg._avg.durationMinutes
      ? Math.round(durationAgg._avg.durationMinutes)
      : 0;

    const totalPages = Math.ceil(total / take) || 1;

    return {
      items: sessions.map(this.formatSession),
      summary: {
        totalCount: completedCount + skippedCount + restCount,
        completedCount,
        skippedCount,
        restCount,
        totalVolume: Math.round(totalVolume * 10) / 10,
        totalSets,
        avgDurationMinutes,
      },
      meta: {
        total,
        page: pageNumber,
        limit: take,
        totalPages,
        hasNextPage: pageNumber < totalPages,
        hasPreviousPage: pageNumber > 1,
      },
    };
  }

  /**
   * Skip a workout with reason and optional note (Phase 7)
   */
  async skipSession(
    userId: string,
    dto: SkipSessionDto,
  ): Promise<WorkoutSessionDto> {
    const now = new Date();

    // 1. If explicit sessionId is passed (e.g. aborting active session)
    if (dto.sessionId) {
      const session = await this.prisma.workoutSession.findUnique({
        where: { id: dto.sessionId },
      });
      if (!session || session.userId !== userId) {
        throw new NotFoundException('Workout session not found');
      }

      const updated = await this.prisma.workoutSession.update({
        where: { id: dto.sessionId },
        data: {
          status: WorkoutSessionStatus.SKIPPED,
          skipReason: dto.skipReason.trim(),
          note: dto.note?.trim() || null,
          endedAt: now,
          durationMinutes: session.startedAt
            ? Math.max(
                1,
                Math.round(
                  (now.getTime() - new Date(session.startedAt).getTime()) /
                    60000,
                ),
              )
            : 0,
        },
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
      });

      return this.formatSession(updated);
    }

    // 2. If workoutDayId is passed, check for existing active session or resolve name
    let sessionName = 'Skipped Workout';
    if (dto.workoutDayId) {
      const workoutDay = await this.prisma.workoutDay.findUnique({
        where: { id: dto.workoutDayId },
      });
      if (workoutDay) {
        sessionName = workoutDay.name;
      }

      const activeSession = await this.prisma.workoutSession.findFirst({
        where: {
          userId,
          workoutDayId: dto.workoutDayId,
          status: WorkoutSessionStatus.IN_PROGRESS,
        },
      });

      if (activeSession) {
        const updated = await this.prisma.workoutSession.update({
          where: { id: activeSession.id },
          data: {
            status: WorkoutSessionStatus.SKIPPED,
            skipReason: dto.skipReason.trim(),
            note: dto.note?.trim() || null,
            endedAt: now,
          },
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
        });
        return this.formatSession(updated);
      }
    }

    // 3. Create fresh skipped workout session record
    const created = await this.prisma.workoutSession.create({
      data: {
        userId,
        workoutDayId: dto.workoutDayId || null,
        name: sessionName,
        status: WorkoutSessionStatus.SKIPPED,
        skipReason: dto.skipReason.trim(),
        note: dto.note?.trim() || null,
        startedAt: now,
        endedAt: now,
        durationMinutes: 0,
      },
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
    });

    return this.formatSession(created);
  }

  /**
   * Log a rest day with optional recovery note (Phase 7)
   */
  async logRestDay(
    userId: string,
    dto: LogRestDto,
  ): Promise<WorkoutSessionDto> {
    const now = new Date();
    let sessionName = 'Rest Day';

    if (dto.workoutDayId) {
      const workoutDay = await this.prisma.workoutDay.findUnique({
        where: { id: dto.workoutDayId },
      });
      if (workoutDay) {
        sessionName = workoutDay.name;
      }
    }

    const created = await this.prisma.workoutSession.create({
      data: {
        userId,
        workoutDayId: dto.workoutDayId || null,
        name: sessionName,
        status: WorkoutSessionStatus.REST,
        note: dto.note?.trim() || null,
        startedAt: now,
        endedAt: now,
        durationMinutes: 0,
      },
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
    });

    return this.formatSession(created);
  }

  /**
   * Update session metadata
   */
  async updateSession(
    userId: string,
    id: string,
    dto: UpdateSessionDto,
  ): Promise<WorkoutSessionDto> {
    const session = await this.prisma.workoutSession.findUnique({
      where: { id },
    });
    if (!session || session.userId !== userId) {
      throw new NotFoundException('Workout session not found');
    }

    const updated = await this.prisma.workoutSession.update({
      where: { id },
      data: {
        name: dto.name?.trim() ?? undefined,
        status: dto.status ?? undefined,
        note: dto.note !== undefined ? dto.note : undefined,
        skipReason: dto.skipReason !== undefined ? dto.skipReason : undefined,
        endedAt: dto.endedAt ? new Date(dto.endedAt) : undefined,
        durationMinutes: dto.durationMinutes ?? undefined,
      },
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
    });

    return this.formatSession(updated);
  }

  /**
   * Finish and complete a workout session
   */
  async completeSession(
    userId: string,
    id: string,
    dto: CompleteSessionDto,
  ): Promise<WorkoutSessionDto> {
    const session = await this.prisma.workoutSession.findUnique({
      where: { id },
    });
    if (!session || session.userId !== userId) {
      throw new NotFoundException('Workout session not found');
    }

    const endedAt = new Date();
    let durationMinutes = dto.durationMinutes;

    if (durationMinutes === undefined && session.startedAt) {
      const diffMs = endedAt.getTime() - new Date(session.startedAt).getTime();
      durationMinutes = Math.max(1, Math.round(diffMs / (1000 * 60)));
    }

    const updated = await this.prisma.workoutSession.update({
      where: { id },
      data: {
        status: WorkoutSessionStatus.COMPLETED,
        endedAt,
        durationMinutes: durationMinutes || 1,
        note: dto.note !== undefined ? dto.note : session.note,
      },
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
    });

    return this.formatSession(updated);
  }

  /**
   * Cancel and discard a workout session
   */
  async cancelSession(
    userId: string,
    id: string,
  ): Promise<{ success: boolean; message: string }> {
    const session = await this.prisma.workoutSession.findUnique({
      where: { id },
    });
    if (!session || session.userId !== userId) {
      throw new NotFoundException('Workout session not found');
    }

    await this.prisma.workoutSession.delete({ where: { id } });
    return { success: true, message: 'Workout session discarded' };
  }

  /**
   * Add exercise to active session
   */
  async addExerciseLog(
    userId: string,
    sessionId: string,
    dto: AddExerciseLogDto,
  ): Promise<WorkoutSessionDto> {
    const session = await this.prisma.workoutSession.findUnique({
      where: { id: sessionId },
      include: { exerciseLogs: true },
    });

    if (!session || session.userId !== userId) {
      throw new NotFoundException('Workout session not found');
    }

    const exercise = await this.prisma.exercise.findUnique({
      where: { id: dto.exerciseId },
    });
    if (!exercise) {
      throw new NotFoundException('Exercise not found');
    }

    const nextOrder =
      dto.order !== undefined ? dto.order : session.exerciseLogs.length + 1;

    const defaultSets = exercise.defaultSets || 3;
    const isTimeBased = exercise.trackingType === 'TIME';
    const defaultReps = exercise.defaultRepsMin || 10;
    const defaultDuration = exercise.defaultDurationSeconds ?? 60;
    const initialSets: any[] = [];

    for (let s = 1; s <= defaultSets; s++) {
      initialSets.push({
        type: SetType.WORKING,
        setNumber: s,
        reps: isTimeBased ? null : defaultReps,
        durationSeconds: isTimeBased ? defaultDuration : null,
        weight: null,
        completed: false,
      });
    }

    await this.prisma.exerciseLog.create({
      data: {
        workoutSessionId: sessionId,
        exerciseId: dto.exerciseId,
        order: nextOrder,
        note: dto.note || null,
        setLogs: {
          create: initialSets,
        },
      },
    });

    return this.getSessionById(userId, sessionId);
  }

  /**
   * Remove exercise from active session
   */
  async removeExerciseLog(
    userId: string,
    sessionId: string,
    exerciseLogId: string,
  ): Promise<WorkoutSessionDto> {
    const session = await this.prisma.workoutSession.findUnique({
      where: { id: sessionId },
    });
    if (!session || session.userId !== userId) {
      throw new NotFoundException('Workout session not found');
    }

    await this.prisma.exerciseLog.deleteMany({
      where: {
        id: exerciseLogId,
        workoutSessionId: sessionId,
      },
    });

    return this.getSessionById(userId, sessionId);
  }

  /**
   * Add set to an exercise log
   */
  async createSetLog(
    userId: string,
    exerciseLogId: string,
    dto: CreateSetLogDto,
  ): Promise<SetLogDto> {
    const exerciseLog = await this.prisma.exerciseLog.findUnique({
      where: { id: exerciseLogId },
      include: {
        workoutSession: true,
        setLogs: { orderBy: { setNumber: 'desc' } },
      },
    });

    if (!exerciseLog || exerciseLog.workoutSession.userId !== userId) {
      throw new NotFoundException('Exercise log not found');
    }

    const nextSetNumber =
      dto.setNumber !== undefined
        ? dto.setNumber
        : exerciseLog.setLogs.length > 0
          ? exerciseLog.setLogs[0].setNumber + 1
          : 1;

    const created = await this.prisma.setLog.create({
      data: {
        exerciseLogId,
        type: dto.type || SetType.WORKING,
        setNumber: nextSetNumber,
        reps: dto.reps ?? null,
        durationSeconds: dto.durationSeconds ?? null,
        weight: dto.weight ?? null,
        rpe: dto.rpe ?? null,
        completed: dto.completed ?? false,
        note: dto.note || null,
      },
    });

    return this.formatSetLog(created);
  }

  /**
   * Update individual set metrics (reps, weight, completion, type)
   */
  async updateSetLog(
    userId: string,
    setId: string,
    dto: UpdateSetLogDto,
  ): Promise<SetLogDto> {
    const set = await this.prisma.setLog.findUnique({
      where: { id: setId },
      include: {
        exerciseLog: {
          include: { workoutSession: true },
        },
      },
    });

    if (!set || set.exerciseLog.workoutSession.userId !== userId) {
      throw new NotFoundException('Set log not found');
    }

    const updated = await this.prisma.setLog.update({
      where: { id: setId },
      data: {
        type: dto.type ?? undefined,
        setNumber: dto.setNumber ?? undefined,
        reps: dto.reps !== undefined ? dto.reps : undefined,
        durationSeconds:
          dto.durationSeconds !== undefined ? dto.durationSeconds : undefined,
        weight: dto.weight !== undefined ? dto.weight : undefined,
        rpe: dto.rpe !== undefined ? dto.rpe : undefined,
        completed: dto.completed !== undefined ? dto.completed : undefined,
        note: dto.note !== undefined ? dto.note : undefined,
      },
    });

    return this.formatSetLog(updated);
  }

  /**
   * Delete a set log
   */
  async deleteSetLog(
    userId: string,
    setId: string,
  ): Promise<{ success: boolean; message: string }> {
    const set = await this.prisma.setLog.findUnique({
      where: { id: setId },
      include: {
        exerciseLog: {
          include: { workoutSession: true },
        },
      },
    });

    if (!set || set.exerciseLog.workoutSession.userId !== userId) {
      throw new NotFoundException('Set log not found');
    }

    await this.prisma.setLog.delete({ where: { id: setId } });
    return { success: true, message: 'Set removed' };
  }

  /**
   * Get previous performance data for an exercise to display progressive overload references
   */
  async getPreviousPerformance(
    userId: string,
    exerciseId: string,
  ): Promise<PreviousExercisePerformanceDto> {
    const [exercise, recentSessions] = await Promise.all([
      this.prisma.exercise.findUnique({
        where: { id: exerciseId },
      }),
      this.prisma.workoutSession.findMany({
        where: {
          userId,
          status: WorkoutSessionStatus.COMPLETED,
          exerciseLogs: {
            some: { exerciseId },
          },
        },
        orderBy: { startedAt: 'desc' },
        take: 5,
        include: {
          exerciseLogs: {
            where: { exerciseId },
            include: {
              setLogs: {
                orderBy: { setNumber: 'asc' },
              },
            },
          },
        },
      }),
    ]);

    if (!recentSessions.length) {
      return {
        exerciseId,
        exerciseName: exercise?.name,
        lastPerformedAt: null,
        lastSessionName: null,
        previousNote: null,
        estimated1RM: null,
        bestSet: null,
        sets: [],
        historySnippet: [],
      };
    }

    const lastSession = recentSessions[0];
    const log = lastSession.exerciseLogs[0];

    const sets = (log?.setLogs || []).map((s) => ({
      type: s.type as any,
      setNumber: s.setNumber,
      weight:
        s.weight !== null && s.weight !== undefined ? Number(s.weight) : null,
      reps: s.reps ?? null,
      rpe: s.rpe !== null && s.rpe !== undefined ? Number(s.rpe) : null,
      completed: s.completed,
      note: s.note || null,
    }));

    // Calculate Estimated 1RM & Best Set from completed sets
    let best1RM = 0;
    let bestSetObj: {
      weight: number;
      reps: number;
      estimated1RM: number;
    } | null = null;

    for (const s of sets) {
      if (s.completed && s.weight && s.reps && s.weight > 0 && s.reps > 0) {
        const effectiveReps = Math.min(s.reps, 15);
        const e1rm = Math.round(s.weight * (1 + effectiveReps / 30));
        if (e1rm > best1RM) {
          best1RM = e1rm;
          bestSetObj = {
            weight: s.weight,
            reps: s.reps,
            estimated1RM: e1rm,
          };
        }
      }
    }

    const historySnippet = recentSessions.map((sess) => {
      const sessLog = sess.exerciseLogs[0];
      const validSets = sessLog?.setLogs?.filter((s) => s.completed) || [];
      const weights = validSets.map((s) => (s.weight ? Number(s.weight) : 0));
      const maxWeight = weights.length ? Math.max(...weights) : null;
      const rawVolume = validSets.reduce(
        (acc, s) => acc + (s.weight ? Number(s.weight) : 0) * (s.reps || 0),
        0,
      );
      const totalVolume = Math.round(rawVolume * 10) / 10;

      return {
        date: sess.startedAt
          ? new Date(sess.startedAt).toISOString()
          : new Date(sess.createdAt).toISOString(),
        sessionName: sess.name || 'Workout Session',
        maxWeight: maxWeight || null,
        totalVolume: totalVolume > 0 ? totalVolume : null,
        completedSetsCount: validSets.length,
      };
    });

    return {
      exerciseId,
      exerciseName: exercise?.name,
      lastPerformedAt: lastSession.startedAt
        ? new Date(lastSession.startedAt).toISOString()
        : null,
      lastSessionName: lastSession.name || null,
      previousNote: log?.note || null,
      estimated1RM: best1RM > 0 ? best1RM : null,
      bestSet: bestSetObj,
      sets,
      historySnippet,
    };
  }

  /**
   * Get historical performance logs for a single exercise across all completed workouts
   */
  async getExerciseHistory(
    userId: string,
    exerciseId: string,
  ): Promise<ExerciseHistoryItemDto[]> {
    const sessions = await this.prisma.workoutSession.findMany({
      where: {
        userId,
        status: WorkoutSessionStatus.COMPLETED,
        exerciseLogs: {
          some: { exerciseId },
        },
      },
      orderBy: { startedAt: 'desc' },
      take: 50,
      include: {
        exerciseLogs: {
          where: { exerciseId },
          include: {
            setLogs: {
              orderBy: { setNumber: 'asc' },
            },
          },
        },
      },
    });

    return sessions.map((sess) => {
      const log = sess.exerciseLogs[0];
      const sets = (log?.setLogs || []).map((s) => ({
        type: s.type as any,
        setNumber: s.setNumber,
        weight:
          s.weight !== null && s.weight !== undefined ? Number(s.weight) : null,
        reps: s.reps ?? null,
        rpe: s.rpe !== null && s.rpe !== undefined ? Number(s.rpe) : null,
        completed: s.completed,
        note: s.note || null,
      }));

      const completedSets = sets.filter((s) => s.completed);
      const weights = completedSets.map((s) => s.weight || 0);
      const maxWeight = weights.length ? Math.max(...weights) : null;
      const rawVolume = completedSets.reduce(
        (acc, s) => acc + (s.weight || 0) * (s.reps || 0),
        0,
      );
      const totalVolume = Math.round(rawVolume * 10) / 10;

      return {
        sessionId: sess.id,
        sessionName: sess.name || 'Workout Session',
        performedAt: sess.startedAt
          ? new Date(sess.startedAt).toISOString()
          : new Date(sess.createdAt).toISOString(),
        durationMinutes: sess.durationMinutes ?? null,
        exerciseNote: log?.note || null,
        maxWeight: maxWeight || null,
        totalVolume: totalVolume > 0 ? totalVolume : null,
        sets,
      };
    });
  }

  // ---------------------------------------------------------------------------
  // FORMATTERS
  // ---------------------------------------------------------------------------
  private formatSession = (raw: any): WorkoutSessionDto => {
    return {
      id: raw.id,
      userId: raw.userId,
      workoutDayId: raw.workoutDayId || null,
      name: raw.name || null,
      status: raw.status as any,
      skipReason: raw.skipReason || null,
      note: raw.note || null,
      calendarDate: raw.calendarDate || null,
      startedAt: raw.startedAt ? new Date(raw.startedAt).toISOString() : null,
      endedAt: raw.endedAt ? new Date(raw.endedAt).toISOString() : null,
      durationMinutes: raw.durationMinutes ?? null,
      exerciseLogs: raw.exerciseLogs
        ? raw.exerciseLogs.map(this.formatExerciseLog)
        : [],
      createdAt: new Date(raw.createdAt).toISOString(),
      updatedAt: new Date(raw.updatedAt).toISOString(),
    };
  };

  private formatExerciseLog = (raw: any): ExerciseLogDto => {
    const formattedSets = raw.setLogs ? raw.setLogs.map(this.formatSetLog) : [];
    // Sort warm-up sets first, then working sets by setNumber
    formattedSets.sort((a: SetLogDto, b: SetLogDto) => {
      if (a.type === 'WARMUP' && b.type !== 'WARMUP') return -1;
      if (a.type !== 'WARMUP' && b.type === 'WARMUP') return 1;
      return a.setNumber - b.setNumber;
    });

    return {
      id: raw.id,
      workoutSessionId: raw.workoutSessionId,
      exerciseId: raw.exerciseId,
      exercise: raw.exercise
        ? {
            id: raw.exercise.id,
            name: raw.exercise.name,
            category: raw.exercise.category,
            description: raw.exercise.description,
            instructions: raw.exercise.instructions,
            defaultSets: raw.exercise.defaultSets,
            defaultRepsMin: raw.exercise.defaultRepsMin,
            defaultRepsMax: raw.exercise.defaultRepsMax,
            trackingType: raw.exercise.trackingType ?? 'REPS',
            defaultDurationSeconds: raw.exercise.defaultDurationSeconds ?? null,
            orderIndex: raw.exercise.orderIndex,
            isActive: raw.exercise.isActive,
            createdAt: new Date(raw.exercise.createdAt).toISOString(),
            updatedAt: new Date(raw.exercise.updatedAt).toISOString(),
          }
        : undefined,
      order: raw.order,
      note: raw.note || null,
      setLogs: formattedSets,
      createdAt: new Date(raw.createdAt).toISOString(),
      updatedAt: new Date(raw.updatedAt).toISOString(),
    };
  };

  private formatSetLog = (raw: any): SetLogDto => {
    return {
      id: raw.id,
      exerciseLogId: raw.exerciseLogId,
      type: raw.type as any,
      setNumber: raw.setNumber,
      reps: raw.reps ?? null,
      durationSeconds: raw.durationSeconds ?? null,
      weight:
        raw.weight !== null && raw.weight !== undefined
          ? Number(raw.weight)
          : null,
      rpe: raw.rpe !== null && raw.rpe !== undefined ? Number(raw.rpe) : null,
      completed: Boolean(raw.completed),
      note: raw.note || null,
      createdAt: new Date(raw.createdAt).toISOString(),
      updatedAt: new Date(raw.updatedAt).toISOString(),
    };
  };

  // ===========================================================================
  // WORKOUT CALENDAR & HISTORICAL ACTIVITY TRACKING
  // ===========================================================================

  private formatDateInTimezone(date: Date, timezone?: string | null): string {
    try {
      return new Intl.DateTimeFormat('en-CA', {
        timeZone: timezone || 'UTC',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(date);
    } catch {
      return date.toISOString().slice(0, 10);
    }
  }

  private getSessionDateKey(session: any, timezone?: string | null): string {
    if (
      session.calendarDate &&
      /^\d{4}-\d{2}-\d{2}$/.test(session.calendarDate)
    ) {
      return session.calendarDate;
    }
    const refDate = session.endedAt || session.startedAt || session.createdAt;
    return this.formatDateInTimezone(new Date(refDate), timezone);
  }

  async getCalendarMonth(
    userId: string,
    year: number,
    month: number,
    timezone?: string | null,
  ): Promise<CalendarMonthResponseDto> {
    if (
      Number.isNaN(year) ||
      Number.isNaN(month) ||
      year < 2000 ||
      year > 2100 ||
      month < 1 ||
      month > 12
    ) {
      throw new BadRequestException('Invalid year or month');
    }

    const monthPrefix = `${year}-${String(month).padStart(2, '0')}`;
    const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();

    // +/- 1 day buffer to cover all user timezones cleanly
    const rangeStart = new Date(Date.UTC(year, month - 1, 0, 0, 0, 0));
    const rangeEnd = new Date(Date.UTC(year, month, 2, 23, 59, 59));

    const [activeSchedule, rawSessions] = await Promise.all([
      this.prisma.workoutSchedule.findFirst({
        where: { userId, isActive: true, deletedAt: null },
        include: {
          days: {
            include: {
              exercises: {
                orderBy: { orderIndex: 'asc' },
                include: { exercise: true },
              },
            },
          },
        },
      }),
      this.prisma.workoutSession.findMany({
        where: {
          userId,
          status: { not: WorkoutSessionStatus.IN_PROGRESS },
          OR: [
            { calendarDate: { startsWith: `${monthPrefix}-` } },
            { startedAt: { gte: rangeStart, lte: rangeEnd } },
            { endedAt: { gte: rangeStart, lte: rangeEnd } },
          ],
        },
        orderBy: [{ updatedAt: 'desc' }, { createdAt: 'desc' }],
        include: {
          workoutDay: {
            include: {
              schedule: true,
              exercises: {
                orderBy: { orderIndex: 'asc' },
                include: { exercise: true },
              },
            },
          },
          exerciseLogs: {
            orderBy: { order: 'asc' },
            include: {
              exercise: true,
              setLogs: { orderBy: { setNumber: 'asc' } },
            },
          },
        },
      }),
    ]);

    // Map most recent session per calendar date (YYYY-MM-DD)
    const sessionByDate = new Map<string, any>();
    for (const s of rawSessions) {
      const key = this.getSessionDateKey(s, timezone);
      if (key.startsWith(`${monthPrefix}-`) && !sessionByDate.has(key)) {
        sessionByDate.set(key, s);
      }
    }

    const days: Record<string, CalendarDayEntryDto> = {};
    const summary = {
      workedOut: 0,
      partiallyCompleted: 0,
      skipped: 0,
      restDay: 0,
      notWorkedOut: 0,
    };

    for (let dayNum = 1; dayNum <= daysInMonth; dayNum++) {
      const dateKey = `${monthPrefix}-${String(dayNum).padStart(2, '0')}`;
      const dayOfWeek = new Date(Date.UTC(year, month - 1, dayNum)).getUTCDay();

      const matchedScheduledDay =
        activeSchedule?.days.find((d) => d.dayOfWeek === dayOfWeek) || null;

      const scheduledDay: CalendarScheduledDayDto | null =
        matchedScheduledDay && activeSchedule
          ? {
              id: matchedScheduledDay.id,
              name: matchedScheduledDay.name,
              isRestDay: matchedScheduledDay.isRestDay,
              scheduleId: activeSchedule.id,
              scheduleName: activeSchedule.name,
              exercises: matchedScheduledDay.exercises.map((e) => ({
                exerciseId: e.exerciseId,
                name: e.exercise.name,
                category: e.exercise.category,
                trackingType: (e.exercise.trackingType ?? 'REPS') as any,
                targetSets: e.targetSets,
                targetRepsMin: e.targetRepsMin,
                targetRepsMax: e.targetRepsMax,
                targetDurationSeconds: e.targetDurationSeconds ?? null,
              })),
            }
          : null;

      const rawSession = sessionByDate.get(dateKey) || null;
      const completedExercises: CalendarExerciseStatusDto[] = [];
      const skippedExercises: CalendarExerciseStatusDto[] = [];
      let status: CalendarDayStatus | null = null;

      if (rawSession) {
        const loggedIds = new Set<string>();
        for (const log of rawSession.exerciseLogs || []) {
          loggedIds.add(log.exerciseId);
          const totalSets = log.setLogs?.length || 0;
          const setsCompleted =
            log.setLogs?.filter((st: any) => st.completed).length || 0;
          const item: CalendarExerciseStatusDto = {
            exerciseId: log.exerciseId,
            name: log.exercise?.name || 'Exercise',
            category: log.exercise?.category || 'OTHER',
            trackingType: (log.exercise?.trackingType ?? 'REPS') as any,
            setsCompleted,
            totalSets,
            note: log.note || null,
          };

          if (setsCompleted > 0) {
            completedExercises.push(item);
          } else {
            skippedExercises.push(item);
          }
        }

        // For automatic (non-calendar-edited) sessions, compare against the linked workout day
        // to surface any planned exercises that were skipped.
        if (
          !rawSession.calendarDate &&
          (rawSession.status === 'COMPLETED' ||
            rawSession.status === 'PARTIALLY_COMPLETED')
        ) {
          const referenceDay = rawSession.workoutDay || matchedScheduledDay;
          if (referenceDay && !referenceDay.isRestDay) {
            for (const planned of referenceDay.exercises || []) {
              if (!loggedIds.has(planned.exerciseId)) {
                skippedExercises.push({
                  exerciseId: planned.exerciseId,
                  name: planned.exercise?.name || 'Exercise',
                  category: planned.exercise?.category || 'OTHER',
                  trackingType: (planned.exercise?.trackingType ??
                    'REPS') as any,
                  setsCompleted: 0,
                  totalSets: planned.targetSets ?? 3,
                  note: null,
                });
              }
            }
          }
        }

        const rawStatus = rawSession.status as CalendarDayStatus;
        if (
          !rawSession.calendarDate &&
          rawStatus === 'COMPLETED' &&
          completedExercises.length > 0 &&
          skippedExercises.length > 0
        ) {
          status = 'PARTIALLY_COMPLETED';
        } else if (
          rawStatus === 'COMPLETED' ||
          rawStatus === 'PARTIALLY_COMPLETED' ||
          rawStatus === 'SKIPPED' ||
          rawStatus === 'REST' ||
          rawStatus === 'NOT_WORKED_OUT'
        ) {
          status = rawStatus;
        }

        if (status === 'COMPLETED') summary.workedOut++;
        else if (status === 'PARTIALLY_COMPLETED') summary.partiallyCompleted++;
        else if (status === 'SKIPPED') summary.skipped++;
        else if (status === 'REST') summary.restDay++;
        else if (status === 'NOT_WORKED_OUT') summary.notWorkedOut++;
      }

      days[dateKey] = {
        date: dateKey,
        dayOfWeek,
        status,
        scheduledDay,
        session: rawSession ? this.formatSession(rawSession) : null,
        completedExercises,
        skippedExercises,
      };
    }

    return {
      year,
      month,
      days,
      summary,
    };
  }

  private async findExistingSessionForDate(
    userId: string,
    date: string,
    timezone?: string | null,
  ) {
    const exact = await this.prisma.workoutSession.findFirst({
      where: {
        userId,
        calendarDate: date,
        status: { not: WorkoutSessionStatus.IN_PROGRESS },
      },
      orderBy: { updatedAt: 'desc' },
    });
    if (exact) return exact;

    const anchor = new Date(`${date}T12:00:00.000Z`);
    const start = new Date(anchor.getTime() - 36 * 60 * 60 * 1000);
    const end = new Date(anchor.getTime() + 36 * 60 * 60 * 1000);

    const candidates = await this.prisma.workoutSession.findMany({
      where: {
        userId,
        status: { not: WorkoutSessionStatus.IN_PROGRESS },
        OR: [
          { startedAt: { gte: start, lte: end } },
          { endedAt: { gte: start, lte: end } },
        ],
      },
      orderBy: { updatedAt: 'desc' },
    });

    return (
      candidates.find((s) => this.getSessionDateKey(s, timezone) === date) ||
      null
    );
  }

  private parseValidCalendarDate(date: string): Date {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      throw new BadRequestException('Date must be in YYYY-MM-DD format');
    }
    const anchorDate = new Date(`${date}T12:00:00.000Z`);
    if (
      Number.isNaN(anchorDate.getTime()) ||
      anchorDate.toISOString().slice(0, 10) !== date
    ) {
      throw new BadRequestException('Invalid calendar date');
    }
    return anchorDate;
  }

  async upsertCalendarEntry(
    userId: string,
    date: string,
    dto: UpsertCalendarEntryDto,
    timezone?: string | null,
  ): Promise<WorkoutSessionDto> {
    const anchorDate = this.parseValidCalendarDate(date);

    let resolvedWorkoutDayName: string | null = null;
    if (dto.workoutDayId) {
      const day = await this.prisma.workoutDay.findFirst({
        where: { id: dto.workoutDayId, schedule: { userId } },
      });
      if (!day) {
        throw new NotFoundException('Selected workout day not found');
      }
      resolvedWorkoutDayName = day.name;
    }

    // Validate submitted exercise IDs exist to prevent raw FK errors
    let validExerciseIds: Set<string> | null = null;
    if (dto.exercises && dto.exercises.length > 0) {
      const requestedIds = [...new Set(dto.exercises.map((e) => e.exerciseId))];
      const found = await this.prisma.exercise.findMany({
        where: { id: { in: requestedIds } },
        select: { id: true },
      });
      validExerciseIds = new Set(found.map((e) => e.id));
    }

    const existing = await this.findExistingSessionForDate(
      userId,
      date,
      timezone,
    );

    const statusLabelFallback =
      dto.status === 'REST'
        ? 'Rest Day'
        : dto.status === 'SKIPPED'
          ? 'Skipped Workout'
          : dto.status === 'NOT_WORKED_OUT'
            ? 'Not Worked Out'
            : 'Workout Session';

    const sessionName =
      dto.name?.trim() || resolvedWorkoutDayName || statusLabelFallback;

    const saved = await this.prisma.$transaction(async (tx) => {
      let sessionId: string;

      if (existing) {
        await tx.workoutSession.update({
          where: { id: existing.id },
          data: {
            calendarDate: date,
            status: dto.status as WorkoutSessionStatus,
            workoutDayId:
              dto.workoutDayId !== undefined
                ? dto.workoutDayId || null
                : existing.workoutDayId,
            name: sessionName,
            skipReason:
              dto.status === 'SKIPPED' ? dto.skipReason?.trim() || null : null,
            note: dto.note?.trim() || null,
            durationMinutes:
              dto.durationMinutes !== undefined
                ? dto.durationMinutes
                : existing.durationMinutes,
            endedAt: existing.endedAt || anchorDate,
          },
        });
        sessionId = existing.id;
      } else {
        const created = await tx.workoutSession.create({
          data: {
            userId,
            calendarDate: date,
            status: dto.status as WorkoutSessionStatus,
            workoutDayId: dto.workoutDayId || null,
            name: sessionName,
            skipReason:
              dto.status === 'SKIPPED' ? dto.skipReason?.trim() || null : null,
            note: dto.note?.trim() || null,
            durationMinutes: dto.durationMinutes ?? null,
            startedAt: anchorDate,
            endedAt: anchorDate,
          },
        });
        sessionId = created.id;
      }

      if (dto.exercises !== undefined) {
        await tx.exerciseLog.deleteMany({
          where: { workoutSessionId: sessionId },
        });

        const exercisesToInsert = validExerciseIds
          ? dto.exercises.filter((ex) => validExerciseIds!.has(ex.exerciseId))
          : dto.exercises;

        for (let idx = 0; idx < exercisesToInsert.length; idx++) {
          const ex = exercisesToInsert[idx];
          const setCount = Math.max(1, ex.sets ?? 3);
          const setsData = Array.from({ length: setCount }, (_, sIdx) => ({
            type: SetType.WORKING,
            setNumber: sIdx + 1,
            reps: ex.reps ?? null,
            durationSeconds: ex.durationSeconds ?? null,
            weight: ex.weight ?? null,
            completed: ex.completed,
          }));

          await tx.exerciseLog.create({
            data: {
              workoutSessionId: sessionId,
              exerciseId: ex.exerciseId,
              order: idx + 1,
              note: ex.note?.trim() || null,
              setLogs: {
                create: setsData,
              },
            },
          });
        }
      }

      return tx.workoutSession.findUniqueOrThrow({
        where: { id: sessionId },
        include: {
          exerciseLogs: {
            orderBy: { order: 'asc' },
            include: {
              exercise: true,
              setLogs: { orderBy: { setNumber: 'asc' } },
            },
          },
        },
      });
    });

    return this.formatSession(saved);
  }

  async deleteCalendarEntry(
    userId: string,
    date: string,
    timezone?: string | null,
  ): Promise<{ success: boolean; message: string }> {
    this.parseValidCalendarDate(date);

    const existing = await this.findExistingSessionForDate(
      userId,
      date,
      timezone,
    );

    if (!existing) {
      throw new NotFoundException(`No workout entry found for ${date}`);
    }

    await this.prisma.workoutSession.delete({
      where: { id: existing.id },
    });

    return {
      success: true,
      message: `Workout entry for ${date} deleted`,
    };
  }
}
