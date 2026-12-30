/**
 * LiftUp PWA Service Worker
 * Offline shell caching, safe cache invalidation, and zero interception of API or Next.js RSC requests.
 */

const CACHE_VERSION = 'liftup-v1.6.0';
const STATIC_CACHE = `liftup-static-${CACHE_VERSION}`;
const RUNTIME_CACHE = `liftup-runtime-${CACHE_VERSION}`;
const OFFLINE_FALLBACK = '/offline';

const PRECACHE_ASSETS = [
  OFFLINE_FALLBACK,
  '/manifest.webmanifest',
  '/favicon.ico',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/icon-maskable-192.png',
  '/icons/icon-maskable-512.png',
  '/apple-touch-icon.png',
];

// 1. Install Event: Precache offline shell & static icons
// Note: Do NOT auto-skipWaiting so active users see the update prompt with release notes
// and control when the app reloads via the SKIP_WAITING message.
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then(cache => {
      return cache.addAll(PRECACHE_ASSETS);
    }),
  );
});

// 2. Activate Event: Clean up stale caches and claim clients immediately
self.addEventListener('activate', event => {
  const currentCaches = [STATIC_CACHE, RUNTIME_CACHE];

  event.waitUntil(
    caches
      .keys()
      .then(cacheNames => {
        return Promise.all(
          cacheNames.map(cacheName => {
            if (!currentCaches.includes(cacheName)) {
              return caches.delete(cacheName);
            }
          }),
        );
      })
      .then(() => self.clients.claim()),
  );
});

// Helper: Check if request is a Next.js App Router RSC / prefetch / internal data request
function isNextRouterDataRequest(url, request) {
  if (url.searchParams.has('_rsc')) {
    return true;
  }
  if (
    request.headers.get('RSC') === '1' ||
    request.headers.has('Next-Router-Prefetch') ||
    request.headers.has('Next-Router-State-Tree') ||
    request.headers.has('Next-Url')
  ) {
    return true;
  }
  return false;
}

// Helper: Check if request is a sensitive API or mutation
function isApiOrSensitiveRequest(url, request) {
  // Never cache non-GET requests (POST, PUT, DELETE, PATCH)
  if (request.method !== 'GET') {
    return true;
  }

  const pathname = url.pathname;

  // Always bypass version manifest so update checks hit the network
  if (pathname === '/version.json') {
    return true;
  }

  // Next.js API routes or backend API paths
  if (
    pathname.startsWith('/api') ||
    pathname.includes('/auth') ||
    (pathname.includes('/workouts') &&
      request.headers.get('accept')?.includes('application/json')) ||
    (pathname.includes('/exercises') &&
      request.headers.get('accept')?.includes('application/json')) ||
    (pathname.includes('/schedules') &&
      request.headers.get('accept')?.includes('application/json')) ||
    (pathname.includes('/meals') && request.headers.get('accept')?.includes('application/json'))
  ) {
    return true;
  }

  // Cross-origin API calls (e.g., NestJS backend or external API)
  if (url.origin !== self.location.origin) {
    return true;
  }

  // Requests containing authorization headers
  if (request.headers.has('authorization')) {
    return true;
  }

  return false;
}

// 3. Fetch Event
self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);

  // Never intercept or cache requests on localhost / dev servers
  if (url.hostname === 'localhost' || url.hostname === '127.0.0.1') {
    return;
  }

  // Avoid Chromium ERR_CACHE_MISS on only-if-cached requests with non-same-origin mode
  if (request.cache === 'only-if-cached' && request.mode !== 'same-origin') {
    return;
  }

  // A. Bypass API, non-GET, and Next.js App Router RSC/prefetch requests completely
  if (isApiOrSensitiveRequest(url, request) || isNextRouterDataRequest(url, request)) {
    return;
  }

  // B. HTML Document Navigation: Network-First with Offline Page Fallback
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then(response => {
          // Only cache direct, non-redirected 200 HTML responses
          if (
            response &&
            response.status === 200 &&
            !response.redirected &&
            response.type === 'basic'
          ) {
            const responseClone = response.clone();
            caches.open(RUNTIME_CACHE).then(cache => {
              cache.put(request, responseClone);
            });
          }
          return response;
        })
        .catch(async () => {
          const cachedResponse = await caches.match(request);
          if (cachedResponse) {
            return cachedResponse;
          }
          const offlinePage = await caches.match(OFFLINE_FALLBACK);
          return (
            offlinePage ||
            new Response('Offline - No connection available', {
              status: 503,
              statusText: 'Service Unavailable',
              headers: new Headers({ 'Content-Type': 'text/plain' }),
            })
          );
        }),
    );
    return;
  }

  // C. Static Next.js assets (_next/static), CSS, JS, fonts, and images: Stale-While-Revalidate
  if (
    url.pathname.startsWith('/_next/static/') ||
    url.pathname.startsWith('/icons/') ||
    url.pathname.match(/\.(png|jpg|jpeg|svg|webp|ico|woff|woff2|ttf|css|js)$/)
  ) {
    event.respondWith(
      caches.match(request).then(cachedResponse => {
        const fetchPromise = fetch(request).then(networkResponse => {
          if (networkResponse && networkResponse.status === 200) {
            const responseClone = networkResponse.clone();
            caches.open(RUNTIME_CACHE).then(cache => {
              cache.put(request, responseClone);
            });
          }
          return networkResponse;
        });

        if (cachedResponse) {
          fetchPromise.catch(() => {});
          return cachedResponse;
        }

        return fetchPromise;
      }),
    );
    return;
  }

  // All other requests go directly to the network natively (no fallback respondWith(undefined))
});

// 4. Message Event: Allow skipWaiting & cache clearing from client update prompt
self.addEventListener('message', event => {
  if (!event.data) return;
  if (event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
  if (event.data.type === 'CLEAR_CACHES') {
    event.waitUntil(caches.keys().then(keys => Promise.all(keys.map(key => caches.delete(key)))));
  }
});

// 5. Web Push Notification Event (VAPID)
self.addEventListener('push', event => {
  let payload = {
    title: 'LiftUp',
    body: "Time for today's workout!",
    url: '/dashboard',
    tag: 'liftup-notification',
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      payload = { ...payload, ...parsed };
    } catch {
      const text = event.data.text();
      if (text) payload.body = text;
    }
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      tag: payload.tag || 'liftup-notification',
      renotify: true,
      data: {
        url: payload.url || '/dashboard',
      },
    }),
  );
});

// 6. Notification Click Event: Focus existing PWA window or open target URL
self.addEventListener('notificationclick', event => {
  event.notification.close();
  const targetUrl = event.notification?.data?.url || '/dashboard';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(clientList => {
      for (const client of clientList) {
        if ('focus' in client) {
          client.navigate(targetUrl).catch(() => {});
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    }),
  );
});
