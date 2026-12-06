import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import DeviceInfo from 'react-native-device-info';
import { apiUrl, API_URL } from '../config/GlobalVariables';
import type { LoginModel } from '../models/model';
import { withRequestTimeout } from '../utils/requestTimeout';

const identityKey = '@iptv/device_identity_v1';
const loginKey = '@velotv/verified_provider_login_v3';

export interface ProviderIdentity {
  androidId?: string;
  version: string;
  type: number;
}

interface VerifiedLogin {
  login: LoginModel;
  checkedAt: number;
}

export async function loadProviderIdentity(): Promise<ProviderIdentity> {
  const version = DeviceInfo.getVersion();
  const raw = await AsyncStorage.getItem(identityKey).catch(() => null);
  let type = 1;
  try {
    const savedType = Number(raw ? JSON.parse(raw)?.type : 0);
    if (Number.isInteger(savedType) && savedType > 0 && savedType <= 2147483647)
      type = savedType;
  } catch {}
  if (Platform.OS === 'android') {
    const value = (await DeviceInfo.getAndroidId().catch(() => ''))
      .trim()
      .toLowerCase();
    if (
      /^[a-f0-9]{1,16}$/.test(value) &&
      !/^0+$/.test(value) &&
      value !== '9774d56d682e549c'
    ) {
      return { androidId: value.padStart(16, '0'), version, type };
    }
  }
  return { version, type };
}

function identityScope(identity: ProviderIdentity): string {
  return JSON.stringify([API_URL, identity.type, identity.androidId]);
}

export async function restoreProviderLogin(
  identity: ProviderIdentity,
): Promise<VerifiedLogin | null> {
  if (!identity.androidId) return null;
  try {
    const raw = await AsyncStorage.getItem(loginKey);
    const saved = raw ? JSON.parse(raw) : null;
    return saved?.scope === identityScope(identity) ? saved.result : null;
  } catch {
    return null;
  }
}

export async function verifyProviderLogin(
  identity: ProviderIdentity,
): Promise<VerifiedLogin> {
  const { androidId, type, version } = identity;
  if (!androidId) throw new Error('Android ID is unavailable on this device.');
  const response = await withRequestTimeout(
    signal =>
      fetch(apiUrl('/api/apps/devices/login'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal,
        body: JSON.stringify({ android_id: androidId, type, version }),
      }),
    12000,
  );
  if (response.status === 401 || response.status === 403) {
    await AsyncStorage.removeItem(loginKey).catch(() => undefined);
    const error = new Error('Device activation could not be verified.');
    error.name = 'ProviderCredentialsRejected';
    throw error;
  }
  if (!response.ok)
    throw new Error(
      `Provider activation check failed (HTTP ${response.status}).`,
    );
  const login: LoginModel = await response.json();
  if (![-1, 0, 1].includes(login?.status) || login.android_id !== androidId) {
    throw new Error('Invalid provider response.');
  }
  const expiry = login.ExipiredAt;
  if (
    typeof expiry === 'string' &&
    /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}:\d{2}$/.test(expiry)
  ) {
    login.ExipiredAt = expiry.replace(' ', 'T') + 'Z';
  }
  const result = {
    login: {
      ...login,
      playlist: Array.isArray(login.playlist) ? login.playlist : [],
    },
    checkedAt: Date.now(),
  };
  await AsyncStorage.setItem(
    loginKey,
    JSON.stringify({ scope: identityScope(identity), result }),
  ).catch(() => undefined);
  return result;
}
