import {
  Injectable,
  Logger,
  BadRequestException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as webpush from 'web-push';
import { PrismaService } from '../prisma/prisma.service.js';
import { SchedulesService } from '../schedules/schedules.service.js';
import { SubscribePushDto } from './dto/subscribe.dto.js';
import { UpdateNotificationPreferenceDto } from './dto/update-preferences.dto.js';
import type { NotificationPreferenceDto } from '@liftup/types';

export interface PushNotificationPayload {
  title: string;
  body: string;
  url?: string;
  tag?: string;
}

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);
  private readonly vapidPublicKey: string | null;
  private readonly vapidPrivateKey: string | null;
  private readonly vapidSubject: string;
  private readonly vapidConfigured: boolean;

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
    private readonly schedulesService: SchedulesService,
  ) {
    this.vapidPublicKey =
      this.configService.get<string>('VAPID_PUBLIC_KEY')?.trim() || null;
    this.vapidPrivateKey =
      this.configService.get<string>('VAPID_PRIVATE_KEY')?.trim() || null;
    this.vapidSubject =
      this.configService.get<string>('VAPID_SUBJECT')?.trim() ||
      'mailto:notifications@liftup.app';

    if (this.vapidPublicKey && this.vapidPrivateKey) {
      webpush.setVapidDetails(
        this.vapidSubject,
        this.vapidPublicKey,
        this.vapidPrivateKey,
      );
      this.vapidConfigured = true;
    } else {
      this.vapidConfigured = false;
      this.logger.warn(
        'VAPID_PUBLIC_KEY or VAPID_PRIVATE_KEY not configured; Web Push sending is disabled.',
      );
    }
  }

  getVapidPublicKey(): { publicKey: string | null; configured: boolean } {
    return {
      publicKey: this.vapidPublicKey,
      configured: this.vapidConfigured,
    };
  }

  async getPreferences(userId: string): Promise<NotificationPreferenceDto> {
    const [pref, subscribedDevicesCount] = await Promise.all([
      this.prisma.notificationPreference.findUnique({
        where: { userId },
      }),
      this.prisma.pushSubscription.count({
        where: { userId },
      }),
    ]);

    return {
      enabled: pref?.enabled ?? false,
      workoutReminderEnabled: pref?.workoutReminderEnabled ?? true,
      workoutReminderTime: pref?.workoutReminderTime ?? '07:30',
      subscribedDevicesCount,
      vapidConfigured: this.vapidConfigured,
    };
  }

  async subscribe(
    userId: string,
    dto: SubscribePushDto,
  ): Promise<NotificationPreferenceDto> {
    await this.prisma.pushSubscription.upsert({
      where: { endpoint: dto.endpoint },
      create: {
        userId,
        endpoint: dto.endpoint,
        p256dh: dto.keys.p256dh,
        auth: dto.keys.auth,
        userAgent: dto.userAgent?.slice(0, 250) || null,
      },
      update: {
        userId,
        p256dh: dto.keys.p256dh,
        auth: dto.keys.auth,
        userAgent: dto.userAgent?.slice(0, 250) || null,
      },
    });

    await this.prisma.notificationPreference.upsert({
      where: { userId },
      create: {
        userId,
        enabled: true,
        workoutReminderEnabled: true,
        workoutReminderTime: '07:30',
      },
      update: {
        enabled: true,
      },
    });

    return this.getPreferences(userId);
  }

  async unsubscribe(
    userId: string,
    endpoint: string,
  ): Promise<NotificationPreferenceDto> {
    await this.prisma.pushSubscription.deleteMany({
      where: { userId, endpoint },
    });

    const remaining = await this.prisma.pushSubscription.count({
      where: { userId },
    });

    if (remaining === 0) {
      await this.prisma.notificationPreference.upsert({
        where: { userId },
        create: {
          userId,
          enabled: false,
          workoutReminderEnabled: true,
          workoutReminderTime: '07:30',
        },
        update: {
          enabled: false,
        },
      });
    }

    return this.getPreferences(userId);
  }

  async updatePreferences(
    userId: string,
    dto: UpdateNotificationPreferenceDto,
  ): Promise<NotificationPreferenceDto> {
    await this.prisma.notificationPreference.upsert({
      where: { userId },
      create: {
        userId,
        enabled: dto.enabled ?? false,
        workoutReminderEnabled: dto.workoutReminderEnabled ?? true,
        workoutReminderTime: dto.workoutReminderTime ?? '07:30',
      },
      update: {
        enabled: dto.enabled,
        workoutReminderEnabled: dto.workoutReminderEnabled,
        workoutReminderTime: dto.workoutReminderTime,
      },
    });

    return this.getPreferences(userId);
  }

  async sendPushToUser(
    userId: string,
    payload: PushNotificationPayload,
  ): Promise<{ sent: number; failed: number }> {
    if (!this.vapidConfigured) {
      throw new ServiceUnavailableException(
        'Push notifications are not configured on the server (missing VAPID keys).',
      );
    }

    const subscriptions = await this.prisma.pushSubscription.findMany({
      where: { userId },
    });

    if (subscriptions.length === 0) {
      return { sent: 0, failed: 0 };
    }

    const message = JSON.stringify({
      title: payload.title,
      body: payload.body,
      url: payload.url || '/dashboard',
      tag: payload.tag || 'liftup-notification',
    });

    let sent = 0;
    let failed = 0;
    const staleIds: string[] = [];

    await Promise.all(
      subscriptions.map(async (sub) => {
        try {
          await webpush.sendNotification(
            {
              endpoint: sub.endpoint,
              keys: {
                p256dh: sub.p256dh,
                auth: sub.auth,
              },
            },
            message,
          );
          sent++;
        } catch (err: any) {
          failed++;
          const statusCode = err?.statusCode;
          if (statusCode === 404 || statusCode === 410) {
            staleIds.push(sub.id);
          } else {
            this.logger.warn(
              `Push delivery failed for user ${userId} (status ${statusCode ?? 'unknown'}): ${err?.message || 'Unknown error'}`,
            );
          }
        }
      }),
    );

    if (staleIds.length > 0) {
      await this.prisma.pushSubscription.deleteMany({
        where: { id: { in: staleIds } },
      });
    }

    return { sent, failed };
  }

  async sendTestNotification(
    userId: string,
    timezone?: string | null,
  ): Promise<{ success: boolean; sent: number; failed: number }> {
    const subscriptionsCount = await this.prisma.pushSubscription.count({
      where: { userId },
    });

    if (subscriptionsCount === 0) {
      throw new BadRequestException(
        'No subscribed devices found. Enable push notifications first.',
      );
    }

    let title = 'LiftUp Test Notification';
    let body = 'Push notifications are working on this device!';

    try {
      const todayWorkout = await this.schedulesService.getTodayWorkout(
        userId,
        timezone,
      );
      if (todayWorkout.today && !todayWorkout.today.isRestDay) {
        const count = todayWorkout.today.exercises?.length || 0;
        title = `Today's Workout: ${todayWorkout.today.name}`;
        body = `${count} ${count === 1 ? 'exercise' : 'exercises'} in ${todayWorkout.scheduleName}. Push notifications are working!`;
      } else if (todayWorkout.today?.isRestDay) {
        title = `Today is a Rest Day (${todayWorkout.scheduleName})`;
        body = 'Recover well! Push notifications are working on this device.';
      }
    } catch {
      // Fall back to default test message
    }

    const result = await this.sendPushToUser(userId, {
      title,
      body,
      url: '/dashboard',
      tag: 'liftup-test',
    });

    return {
      success: result.sent > 0,
      sent: result.sent,
      failed: result.failed,
    };
  }

  /**
   * Dispatch due daily workout reminders for all eligible users.
   * Designed to be triggered every 15 minutes via an external cron (Vercel Cron / cron-job.org).
   */
  async dispatchDueWorkoutReminders(): Promise<{
    checked: number;
    notified: number;
    skipped: number;
  }> {
    if (!this.vapidConfigured) {
      return { checked: 0, notified: 0, skipped: 0 };
    }

    const preferences = await this.prisma.notificationPreference.findMany({
      where: {
        enabled: true,
        workoutReminderEnabled: true,
      },
      include: {
        user: {
          select: {
            id: true,
            timezone: true,
            pushSubscriptions: { select: { id: true } },
          },
        },
      },
    });

    const now = new Date();
    let notified = 0;
    let skipped = 0;

    for (const pref of preferences) {
      if (!pref.user.pushSubscriptions.length) {
        skipped++;
        continue;
      }

      const tz = pref.user.timezone || 'UTC';
      const { dateStr, minutesOfDay } = this.getLocalDateAndMinutes(now, tz);

      // Already notified today
      if (pref.lastWorkoutNotifiedDate === dateStr) {
        skipped++;
        continue;
      }

      const targetMinutes = this.parseHHmmToMinutes(pref.workoutReminderTime);
      if (targetMinutes === null) {
        skipped++;
        continue;
      }

      // Send if current local time is within [targetMinutes, targetMinutes + 30)
      const diff = minutesOfDay - targetMinutes;
      if (diff < 0 || diff >= 30) {
        skipped++;
        continue;
      }

      try {
        const todayWorkout = await this.schedulesService.getTodayWorkout(
          pref.userId,
          tz,
        );

        // Skip if already logged today or if today is a rest day
        if (
          todayWorkout.completedToday ||
          !todayWorkout.today ||
          todayWorkout.today.isRestDay
        ) {
          await this.prisma.notificationPreference.update({
            where: { id: pref.id },
            data: { lastWorkoutNotifiedDate: dateStr },
          });
          skipped++;
          continue;
        }

        const exerciseCount = todayWorkout.today.exercises?.length || 0;
        const result = await this.sendPushToUser(pref.userId, {
          title: `Today's Workout: ${todayWorkout.today.name}`,
          body:
            exerciseCount > 0
              ? `${exerciseCount} ${exerciseCount === 1 ? 'exercise' : 'exercises'} scheduled (${todayWorkout.scheduleName}). Ready to lift?`
              : `Your ${todayWorkout.scheduleName} session is ready for today.`,
          url: '/dashboard',
          tag: `daily-workout-${dateStr}`,
        });

        if (result.sent > 0) {
          await this.prisma.notificationPreference.update({
            where: { id: pref.id },
            data: { lastWorkoutNotifiedDate: dateStr },
          });
          notified++;
        } else {
          skipped++;
        }
      } catch (err: any) {
        this.logger.warn(
          `Failed dispatching reminder for user ${pref.userId}: ${err?.message}`,
        );
        skipped++;
      }
    }

    return {
      checked: preferences.length,
      notified,
      skipped,
    };
  }

  private getLocalDateAndMinutes(
    date: Date,
    timezone: string,
  ): { dateStr: string; minutesOfDay: number } {
    try {
      const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: timezone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
      }).formatToParts(date);

      const get = (type: string) =>
        parts.find((p) => p.type === type)?.value || '00';
      const dateStr = `${get('year')}-${get('month')}-${get('day')}`;
      const minutesOfDay = Number(get('hour')) * 60 + Number(get('minute'));
      return { dateStr, minutesOfDay };
    } catch {
      const dateStr = date.toISOString().slice(0, 10);
      const minutesOfDay = date.getUTCHours() * 60 + date.getUTCMinutes();
      return { dateStr, minutesOfDay };
    }
  }

  private parseHHmmToMinutes(timeStr: string): number | null {
    const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(timeStr);
    if (!match) return null;
    return Number(match[1]) * 60 + Number(match[2]);
  }
}
