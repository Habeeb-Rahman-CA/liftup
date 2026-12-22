'use client';

import type { PushSubscriptionPayload } from '@liftup/types';

export interface PushSupportInfo {
  supported: boolean;
  isIOS: boolean;
  isStandalone: boolean;
  permission: NotificationPermission | 'unsupported';
  reason?: string;
}

export function getPushSupportInfo(): PushSupportInfo {
  if (typeof window === 'undefined') {
    return { supported: false, isIOS: false, isStandalone: false, permission: 'unsupported' };
  }

  const ua = navigator.userAgent || '';
  const isIOS =
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as any).standalone === true;

  const hasSW = 'serviceWorker' in navigator;
  const hasPush = 'PushManager' in window;
  const hasNotification = 'Notification' in window;

  if (isIOS && !isStandalone) {
    return {
      supported: false,
      isIOS,
      isStandalone,
      permission: hasNotification ? Notification.permission : 'unsupported',
      reason:
        'On iPhone/iPad, install LiftUp to your Home Screen first to enable push notifications.',
    };
  }

  if (!hasSW || !hasPush || !hasNotification) {
    return {
      supported: false,
      isIOS,
      isStandalone,
      permission: 'unsupported',
      reason: 'Push notifications are not supported in this browser.',
    };
  }

  return {
    supported: true,
    isIOS,
    isStandalone,
    permission: Notification.permission,
  };
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(new ArrayBuffer(rawData.length));
  for (let i = 0; i < rawData.length; i++) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

async function ensureServiceWorkerRegistration(): Promise<ServiceWorkerRegistration> {
  const existing = await navigator.serviceWorker.getRegistration('/');
  if (existing) {
    return navigator.serviceWorker.ready;
  }
  await navigator.serviceWorker.register('/sw.js', { scope: '/' });
  return navigator.serviceWorker.ready;
}

export async function getCurrentPushSubscription(): Promise<PushSubscription | null> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return null;
  const registration = await navigator.serviceWorker.getRegistration('/');
  if (!registration || !registration.pushManager) return null;
  return registration.pushManager.getSubscription();
}

export async function subscribeBrowserToPush(
  vapidPublicKey: string,
): Promise<PushSubscriptionPayload> {
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    throw new Error(
      permission === 'denied'
        ? 'Notification permission was denied. Please enable it in your browser/device settings.'
        : 'Notification permission was dismissed.',
    );
  }

  const registration = await ensureServiceWorkerRegistration();
  let subscription = await registration.pushManager.getSubscription();

  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
    });
  }

  const json = subscription.toJSON();
  if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) {
    throw new Error('Browser returned an incomplete push subscription.');
  }

  return {
    endpoint: json.endpoint,
    keys: {
      p256dh: json.keys.p256dh,
      auth: json.keys.auth,
    },
    userAgent: navigator.userAgent,
  };
}

export async function unsubscribeBrowserFromPush(): Promise<string | null> {
  const subscription = await getCurrentPushSubscription();
  if (!subscription) return null;
  const endpoint = subscription.endpoint;
  await subscription.unsubscribe();
  return endpoint;
}
