/**
 * Runtime environment helpers for Web, PWA, and Capacitor native shells (Android/iOS).
 */

interface CapacitorWindow extends Window {
  Capacitor?: {
    isNativePlatform?: () => boolean;
    getPlatform?: () => string;
  };
}

/**
 * Returns true when running inside a native Capacitor WebView (Android/iOS),
 * and false on standard Web / PWA browsers.
 */
export function isNativeApp(): boolean {
  if (typeof window === 'undefined') return false;
  const cap = (window as CapacitorWindow).Capacitor;
  if (!cap) return false;
  if (typeof cap.isNativePlatform === 'function') {
    return Boolean(cap.isNativePlatform());
  }
  const platform = typeof cap.getPlatform === 'function' ? cap.getPlatform() : '';
  return platform === 'ios' || platform === 'android';
}

const RAW_API_BASE = (process.env.NEXT_PUBLIC_API_BASE_URL || '').trim().replace(/\/+$/, '');

/**
 * Resolves an API path (e.g. "/api/v1/auth/me") against NEXT_PUBLIC_API_BASE_URL when configured
 * (for bundled native Capacitor builds), or keeps it relative on Web/Vercel so Next.js rewrites apply.
 */
export function apiUrl(path: string): string {
  if (!path) return path;
  if (/^https?:\/\//i.test(path)) return path;
  if (!RAW_API_BASE) return path;
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${RAW_API_BASE}${normalizedPath}`;
}
