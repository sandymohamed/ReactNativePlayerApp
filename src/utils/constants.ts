import { withRequestTimeout } from './requestTimeout';
import { apiUrl } from '../config/GlobalVariables';
import { loadProviderIdentity } from '../services/providerLogin';
// src/utils/constants.ts
import type { Playlist } from '../models/model';
import {playlistSource} from '../services/playlistSource';
import { buildXtreamPlaybackUrl } from '../services/xtreamService';
import {
  updateStandaloneActivity,
  type ContentType,
} from './standaloneActivityStorage';

const contentType = (type: string): ContentType =>
  type === 'live' || type === 'movie' ? type : 'series';

/** Parse query string without URLSearchParams (Hermes doesn't implement .get). */
function parseQueryString(query: string): Record<string, string> {
  const out: Record<string, string> = {};
  if (!query || typeof query !== 'string') return out;
  const pairs = query.split('&');
  for (const p of pairs) {
    const i = p.indexOf('=');
    if (i === -1) continue;
    let k = p.slice(0, i).replace(/\+/g, ' ');
    let v = p.slice(i + 1).replace(/\+/g, ' ');
    try {
      k = decodeURIComponent(k);
      v = decodeURIComponent(v);
    } catch {
      /* leave as-is if malformed */
    }
    if (k) out[k] = v;
  }
  return out;
}

export const tvKey = {
  N1: 49,
  N2: 50,
  N3: 51,
  N4: 52,
  N5: 53,
  N6: 54,
  N7: 55,
  N8: 56,
  N9: 57,
  N0: 48,
  PRECH: 10190,
  VOL_UP: 448,
  VOL_DOWN: 447,
  MUTE: 449,
  CH_UP: 427,
  CH_DOWN: 428,
  TOOLS: 10135,
  ENTER: 13,
  RETURN: 10009,
  INFO: 457,
  EXIT: 10182,
  UP: 38,
  DOWN: 40,
  LEFT: 37,
  RIGHT: 39,
  RED: 403,
  GREEN: 404,
  YELLOW: 405,
  BLUE: 406,
  RW: 412,
  PAUSE: 19,
  FF: 417,
  REC: 416,
  PLAY: 415,
  STOP: 413,
  PLAYPAUSE: 10252,
};

export function generateurl(action: string, playlist: Playlist): string {
  let profile = getetprofile(playlist);
  let url: string;
  if (profile.username) {
    url =
      profile.host +
      '/player_api.php?username=' +
      encodeURIComponent(profile.username) +
      '&password=' +
      encodeURIComponent(profile.password);
    if (action !== '') {
      url += '&action=' + action;
    }
  } else {
    url = profile.host;
  }
  return url;
}

export function generateurlplayer(
  type: string,
  streamid: string,
  ext: string,
  playlist: Playlist,
): string {
  const standalone = playlistSource(playlist);
  if (standalone?.type === 'm3u') return streamid;
  if (standalone)
    return buildXtreamPlaybackUrl(
      standalone,
      type as 'live' | 'movie' | 'series',
      streamid,
      ext,
    );
  let profile = getetprofile(playlist);

  var url =
    profile.host +
    '/' +
    type +
    '/' +
    profile.username +
    '/' +
    profile.password +
    '/' +
    streamid +
    '.' +
    ext;

  return url;
}

export function getetprofile(profile: Playlist) {
  let prof = {
    host: '',
    username: '',
    password: '',
  };
  if (profile.isXS == 0) {
    const qs = profile?.host?.split('?')[1] ?? '';
    const params = parseQueryString(qs);
    const password = params.password;
    const username = params.username;
    const arr = profile.host.split('/');
    const result = arr[0] + '//' + arr[2];
    if (username) prof.username = username;
    if (password) prof.password = password;
    prof.host = result;
  } else {
    var host = profile.host;
    if (host[host.length - 1] === '/') {
      host = host.slice(0, -1);
    }
    prof.username = profile.username;
    prof.password = profile.password;
    prof.host = host;
  }

  return prof;
}

type ProviderActivityResult = { data?: unknown; success?: boolean };

async function requestProviderActivity(
  endpoint: string,
  profile: Playlist,
  payload: object = {},
): Promise<ProviderActivityResult> {
  const { androidId, type } = await loadProviderIdentity();
  if (!androidId) throw new Error('Android ID is unavailable.');
  return withRequestTimeout(async signal => {
    const response = await fetch(apiUrl('/api/v2/' + endpoint), {
      method: 'POST',
      signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...payload,
        android_id: androidId,
        device_type: type,
        profileid: profile.id,
      }),
    });
    if (!response.ok)
      throw new Error(
        `Provider activity request failed (HTTP ${response.status}).`,
      );
    return response.json();
  });
}

let pendingProviderActivity = Promise.resolve();

function writeProviderActivity(
  endpoint: string,
  profile: Playlist,
  payload: object,
): Promise<void> {
  pendingProviderActivity = pendingProviderActivity
    .then(async () => {
      const result = await requestProviderActivity(endpoint, profile, payload);
      if (result.success !== true)
        throw new Error('Unexpected provider activity response.');
    })
    .catch(error => {
      console.warn('[Provider activity] Could not save update:', error.message);
    });
  return pendingProviderActivity;
}

async function changeFavorite(
  streamid: string,
  type: string,
  profile: Playlist,
  enabled: boolean,
): Promise<void> {
  await (profile.standalone
    ? updateStandaloneActivity(
        profile.standalone.id,
        'favorites',
        contentType(type),
        streamid,
        enabled,
      )
    : writeProviderActivity('favorites/createDelete', profile, {
        type,
        streamid,
        enabled,
      }));
}

export function deleterow(
  streamid: string,
  type: string,
  profile: Playlist,
): Promise<void> {
  return changeFavorite(streamid, type, profile, false);
}

export function insertData(
  streamid: string,
  type: string,
  profile: Playlist,
): Promise<void> {
  return changeFavorite(streamid, type, profile, true);
}

export async function insertDatarecent(
  streamid: string,
  type: string,
  profile: Playlist,
): Promise<void> {
  await (profile.standalone
    ? updateStandaloneActivity(
        profile.standalone.id,
        'recents',
        contentType(type),
        streamid,
        true,
      )
    : writeProviderActivity('recents/insertDatarecent', profile, {
        type,
        streamid,
      }));
}

async function readProviderActivity(
  endpoint: string,
  profile: Playlist,
  payload?: object,
): Promise<unknown> {
  await pendingProviderActivity;
  const result = await requestProviderActivity(endpoint, profile, payload);
  if (!('data' in result))
    throw new Error('Invalid provider activity response.');
  return result.data;
}

export function selectall(type: string, profile: Playlist): Promise<unknown> {
  return readProviderActivity('favorites/selectall', profile, { type });
}

export async function selectrecentAll(profile: Playlist): Promise<{
  live?: unknown;
  movie?: unknown;
  serie?: unknown;
} | null> {
  const data = await readProviderActivity('recents/selectrecentAll', profile);
  return data && typeof data === 'object' ? data : null;
}
