import { Platform } from 'react-native';
import { apiUrl } from '../config/GlobalVariables';
import { loadProviderIdentity } from './providerLogin';

type TestingEvent =
  | 'app_opened' | 'home_loaded' | 'playlist_loaded'
  | 'live_category_opened' | 'live_playback_started'
  | 'movies_category_opened' | 'movie_playback_started'
  | 'series_category_opened' | 'episode_playback_started'
  | 'playback_completed' | 'playback_error' | 'playlist_sync_completed';

let registration: Promise<boolean> | null = null;
let identityCache: Awaited<ReturnType<typeof loadProviderIdentity>> | null = null;

function uuid() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = Math.floor(Math.random() * 16);
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

async function identity() {
  if (!identityCache) identityCache = await loadProviderIdentity();
  return identityCache;
}

export async function registerTestingDevice(): Promise<boolean> {
  if (registration) return registration;
  registration = (async () => {
    try {
      const device = await identity();
      if (!device.androidId) return false;
      const response = await fetch(apiUrl('/api/apps/testing/register'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          android_id: device.androidId,
          type: device.type,
          app_version: device.version,
          platform: Platform.isTV ? 'android_tv' : 'android',
        }),
      });
      if (!response.ok) return false;
      const result = await response.json();
      return Boolean(result.enrollment);
    } catch {
      return false;
    } finally {
      registration = null;
    }
  })();
  return registration;
}

export async function trackTestingEvent(eventType: TestingEvent, data: Record<string, unknown> = {}) {
  try {
    const device = await identity();
    if (!device.androidId) return;
    if (!registration && !(await registerTestingDevice())) return;
    const response = await fetch(apiUrl('/api/apps/testing/events'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        android_id: device.androidId,
        type: device.type,
        app_version: device.version,
        platform: Platform.isTV ? 'android_tv' : 'android',
        event_id: uuid(),
        event_type: eventType,
        occurred_at: new Date().toISOString(),
        data,
      }),
    });
    if (!response.ok && response.status !== 403) {
      console.warn('[VeloTV Testing] Event was not accepted:', response.status);
    }
  } catch {
    // Testing analytics must never interrupt playback or app startup.
  }
}

export async function initializeTestingTracking() {
  if (await registerTestingDevice()) {
    await trackTestingEvent('app_opened');
    await trackTestingEvent('home_loaded');
  }
}
