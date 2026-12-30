import { isNativeApp } from './runtime';

const DAILY_REMINDER_ID = 1001;

/**
 * Schedule or cancel a daily local workout reminder on native Android/iOS via Capacitor.
 * On Web/PWA, returns false so the caller continues using VAPID Web Push.
 */
export async function syncNativeDailyReminder(
  enabled: boolean,
  timeHHmm: string,
): Promise<boolean> {
  if (!isNativeApp()) return false;

  try {
    const { LocalNotifications } = await import('@capacitor/local-notifications');

    if (!enabled) {
      await LocalNotifications.cancel({ notifications: [{ id: DAILY_REMINDER_ID }] });
      return true;
    }

    const perm = await LocalNotifications.requestPermissions();
    if (perm.display !== 'granted') {
      throw new Error('Notification permission denied on this device.');
    }

    const [hourStr, minuteStr] = timeHHmm.split(':');
    const hour = Number.parseInt(hourStr, 10);
    const minute = Number.parseInt(minuteStr, 10);
    if (Number.isNaN(hour) || Number.isNaN(minute)) {
      return false;
    }

    await LocalNotifications.cancel({ notifications: [{ id: DAILY_REMINDER_ID }] });
    await LocalNotifications.schedule({
      notifications: [
        {
          id: DAILY_REMINDER_ID,
          title: 'LiftUp Workout Reminder',
          body: "Time to check today's workout and start lifting.",
          schedule: {
            on: { hour, minute },
            repeats: true,
            allowWhileIdle: true,
          },
        },
      ],
    });
    return true;
  } catch (err) {
    throw err;
  }
}

export async function sendNativeTestNotification(): Promise<boolean> {
  if (!isNativeApp()) return false;

  const { LocalNotifications } = await import('@capacitor/local-notifications');
  const perm = await LocalNotifications.requestPermissions();
  if (perm.display !== 'granted') {
    throw new Error('Notification permission denied on this device.');
  }

  await LocalNotifications.schedule({
    notifications: [
      {
        id: 1002,
        title: 'LiftUp Test Notification',
        body: 'Notifications are working on this device.',
        schedule: { at: new Date(Date.now() + 1000) },
      },
    ],
  });
  return true;
}
