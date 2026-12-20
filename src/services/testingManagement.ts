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
let enrolled = false;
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
  if (enrolled) return true;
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
      enrolled = Boolean(result.enrollment?.status === 'active');
      return enrolled;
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
    if (response.status === 403) {
      enrolled = false;
      return;
    }
    if (!response.ok) console.warn('[VeloTV Testing] Event was not accepted:', response.status);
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


export interface TestingStatus {
  active: boolean;
  testing_device_id?: number;
  campaign_id?: number;
  campaign_name?: string;
  ends_at?: string;
  detailed_tracking?: boolean;
  demo_playlist?: { version: number; data: Record<string, unknown> } | null;
}

export async function getTestingStatus(): Promise<TestingStatus> {
  const device = await identity();
  if (!device.androidId) return { active: false };
  const response = await fetch(apiUrl('/api/apps/testing/status?android_id=' +
    encodeURIComponent(device.androidId) + '&type=' + device.type));
  if (!response.ok) return { active: false };
  return response.json();
}

export async function loadTestingGrant() {
  const status = await getTestingStatus();
  const data = status.demo_playlist?.data;
  if (!status.active || !data || typeof data !== 'object') return null;
  const value = data as Record<string, unknown>;
  if (value.type === 'm3u' && (typeof value.m3uUrl !== 'string' || !/^https?:\/\//i.test(value.m3uUrl))) return null;
  if (value.type === 'xtream' && (typeof value.host !== 'string' || typeof value.username !== 'string' || typeof value.password !== 'string')) return null;
  if (value.type !== 'm3u' && value.type !== 'xtream') return null;
  const expiresAt = status.ends_at
    ? Date.parse(status.ends_at.replace(' ', 'T') + (/[zZ]|[+-]\d\d:\d\d$/.test(status.ends_at) ? '' : 'Z'))
    : NaN;
  if (!Number.isFinite(expiresAt) || expiresAt <= Date.now()) return null;
  return {
    source: 'testing' as const,
    plan: 'testing_campaign' as const,
    status: 'active' as const,
    expiresAt,
    verifiedAt: Date.now(),
  };
}

export async function syncTestingDemoPlaylist(activate = true) {
  const status = await getTestingStatus();
  const { getStandalonePlaylists, saveStandalonePlaylists, setActiveStandalonePlaylist, deleteStandalonePlaylist } = await import('../utils/standaloneStorage');
  if (!status.active) {
    const existing = await getStandalonePlaylists();
    for (const item of existing.filter(value => value.id.startsWith('velotv_testing_demo_'))) await deleteStandalonePlaylist(item.id);
    return false;
  }
  const data = status.demo_playlist?.data;
  const removeDemoPlaylists = async () => {
    const existing = await getStandalonePlaylists();
    for (const item of existing.filter(value => value.id.startsWith('velotv_testing_demo_'))) await deleteStandalonePlaylist(item.id);
  };
  if (!data || typeof data !== 'object') {
    await removeDemoPlaylists();
    return false;
  }
  const value = data as Record<string, unknown>;
  const type = value.type;
  if (type !== 'm3u' && type !== 'xtream') {
    await removeDemoPlaylists();
    return false;
  }
  if (type === 'm3u' && (typeof value.m3uUrl !== 'string' || !/^https?:\/\//i.test(value.m3uUrl))) {
    await removeDemoPlaylists();
    return false;
  }
  if (type === 'xtream' && (typeof value.host !== 'string' || typeof value.username !== 'string' || typeof value.password !== 'string')) {
    await removeDemoPlaylists();
    return false;
  }
  const id = 'velotv_testing_demo_' + String(status.campaign_id);
  const playlists = await getStandalonePlaylists();
  const existing = playlists.find(item => item.id === id);
  const playlist = {
    id,
    name: typeof value.name === 'string' ? value.name.slice(0, 120) : 'VeloTV Test Demo',
    type,
    host: typeof value.host === 'string' ? value.host : undefined,
    username: typeof value.username === 'string' ? value.username : undefined,
    password: typeof value.password === 'string' ? value.password : undefined,
    m3uUrl: typeof value.m3uUrl === 'string' ? value.m3uUrl : undefined,
    createdAt: existing?.createdAt ?? Date.now(),
    updatedAt: Number(status.demo_playlist?.version ?? 1),
    isActive: activate ? true : Boolean(existing?.isActive),
  };
  const next = [...playlists.filter(item => item.id !== id), playlist];
  if (!(await saveStandalonePlaylists(next))) return null;
  if (activate) await setActiveStandalonePlaylist(id);
  await trackTestingEvent('playlist_sync_completed', { playlist_version: status.demo_playlist?.version ?? 1 });
  return playlist;
}

export async function submitTestingFeedback(input: { category: 'bug'|'playback'|'playlist'|'performance'|'ui'|'other'; title: string; description: string; severity: 'low'|'normal'|'high'|'critical' }) {
  const device = await identity();
  if (!device.androidId) throw new Error('Android device identity is unavailable.');
  const response = await fetch(apiUrl('/api/apps/testing/feedback'), {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ android_id: device.androidId, type: device.type, ...input }),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok) throw new Error(result?.message || 'Could not submit testing feedback.');
  return result;
}
