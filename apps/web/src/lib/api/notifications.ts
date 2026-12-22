import type {
  PushSubscriptionPayload,
  NotificationPreferenceDto,
  UpdateNotificationPreferencePayload,
} from '@liftup/types';
import { requestJson } from './client';

export const notificationsApi = {
  getVapidPublicKey(): Promise<{ publicKey: string | null; configured: boolean }> {
    return requestJson(
      '/api/v1/notifications/vapid-public-key',
      'Failed to load push notification configuration',
      { cache: 'no-store' },
    );
  },

  getPreferences(): Promise<NotificationPreferenceDto> {
    return requestJson(
      '/api/v1/notifications/preferences',
      'Failed to load notification preferences',
      { cache: 'no-store' },
    );
  },

  subscribe(payload: PushSubscriptionPayload): Promise<NotificationPreferenceDto> {
    return requestJson('/api/v1/notifications/subscribe', 'Failed to subscribe to notifications', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  unsubscribe(endpoint: string): Promise<NotificationPreferenceDto> {
    return requestJson(
      '/api/v1/notifications/unsubscribe',
      'Failed to unsubscribe from notifications',
      {
        method: 'DELETE',
        body: JSON.stringify({ endpoint }),
      },
    );
  },

  updatePreferences(
    payload: UpdateNotificationPreferencePayload,
  ): Promise<NotificationPreferenceDto> {
    return requestJson(
      '/api/v1/notifications/preferences',
      'Failed to update notification preferences',
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      },
    );
  },

  sendTest(): Promise<{ success: boolean; sent: number; failed: number }> {
    return requestJson('/api/v1/notifications/test', 'Failed to send test notification', {
      method: 'POST',
    });
  },
};
