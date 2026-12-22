import currentVersionData from '../../public/version.json';

export interface ReleaseInfo {
  version: string;
  releasedAt?: string;
  title?: string;
  notes: string[];
}

export const CURRENT_RELEASE: ReleaseInfo = {
  version: currentVersionData.version,
  releasedAt: currentVersionData.releasedAt,
  title: currentVersionData.title,
  notes: Array.isArray(currentVersionData.notes) ? currentVersionData.notes : [],
};

export const APP_VERSION = CURRENT_RELEASE.version;

/**
 * Compare two semver strings (e.g. "1.2.0" vs "1.1.0").
 * Returns true if remoteVersion is strictly newer than currentVersion,
 * or if they differ when non-semver strings are used.
 */
export function isNewerVersion(remoteVersion: string, currentVersion: string): boolean {
  const cleanRemote = remoteVersion.trim().replace(/^v/i, '');
  const cleanCurrent = currentVersion.trim().replace(/^v/i, '');

  if (!cleanRemote || cleanRemote === cleanCurrent) return false;

  const rParts = cleanRemote.split('.').map(n => Number.parseInt(n, 10));
  const cParts = cleanCurrent.split('.').map(n => Number.parseInt(n, 10));

  if (rParts.some(Number.isNaN) || cParts.some(Number.isNaN)) {
    return cleanRemote !== cleanCurrent;
  }

  const len = Math.max(rParts.length, cParts.length);
  for (let i = 0; i < len; i++) {
    const r = rParts[i] ?? 0;
    const c = cParts[i] ?? 0;
    if (r > c) return true;
    if (r < c) return false;
  }

  return false;
}

/**
 * Fetch the latest deployed /version.json bypassing browser and service worker caches.
 */
export async function fetchLatestRelease(): Promise<ReleaseInfo | null> {
  try {
    const res = await fetch(`/version.json?t=${Date.now()}`, {
      cache: 'no-store',
      headers: {
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        Pragma: 'no-cache',
      },
    });

    if (!res.ok) return null;

    const data = await res.json();
    if (!data || typeof data.version !== 'string') return null;

    return {
      version: data.version,
      releasedAt: typeof data.releasedAt === 'string' ? data.releasedAt : undefined,
      title: typeof data.title === 'string' ? data.title : undefined,
      notes: Array.isArray(data.notes)
        ? data.notes.filter((n: unknown): n is string => typeof n === 'string')
        : [],
    };
  } catch {
    return null;
  }
}
