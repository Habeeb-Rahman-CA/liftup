'use client';

import { useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { isNativeApp } from '@/lib/runtime';

/**
 * Native Capacitor lifecycle bridge (StatusBar, SplashScreen, Android hardware Back button).
 * Completely inactive on standard Web / PWA browsers.
 */
export function CapacitorBridge() {
  const router = useRouter();
  const pathname = usePathname();

  // Configure native StatusBar & hide SplashScreen once on mount
  useEffect(() => {
    if (!isNativeApp()) return;

    void (async () => {
      try {
        const { StatusBar, Style } = await import('@capacitor/status-bar');
        await StatusBar.setStyle({ style: Style.Dark });
        await StatusBar.setBackgroundColor({ color: '#09090b' });
      } catch {
        // Ignore on unsupported platforms
      }

      try {
        const { SplashScreen } = await import('@capacitor/splash-screen');
        await SplashScreen.hide();
      } catch {
        // Ignore if splash screen already hidden
      }
    })();
  }, []);

  // Handle Android hardware Back button gracefully
  useEffect(() => {
    if (!isNativeApp()) return;

    let removeListener: (() => Promise<void>) | null = null;

    void (async () => {
      try {
        const { App } = await import('@capacitor/app');
        const handle = await App.addListener('backButton', ({ canGoBack }) => {
          const isRootScreen =
            pathname === '/dashboard' || pathname === '/login' || pathname === '/';
          if (canGoBack && !isRootScreen) {
            router.back();
          } else {
            void App.minimizeApp().catch(() => App.exitApp());
          }
        });
        removeListener = () => handle.remove();
      } catch {
        // Ignore if plugin unavailable
      }
    })();

    return () => {
      if (removeListener) {
        void removeListener();
      }
    };
  }, [pathname, router]);

  return null;
}
