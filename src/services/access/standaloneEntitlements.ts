import AsyncStorage from '@react-native-async-storage/async-storage';
import {NativeModules, Platform} from 'react-native';
import {
  API_URL,
  apiUrl,
  GOOGLE_PLAY_BASE_PLAN_ID,
  GOOGLE_PLAY_PRODUCT_ID,
} from '../../config/GlobalVariables';
import type {AccessGrant} from '../../models/access';
import {loadProviderIdentity} from '../providerLogin';

type Source = 'trial' | 'google_play';
type Billing = {
  ownedTokens(productId: string): Promise<string[]>;
  buy(productId: string, basePlanId: string, androidId: string): Promise<string[]>;
};

const billing = NativeModules.VeloPlayBilling as Billing | undefined;
export const isPlayConfigured = Platform.OS === 'android' &&
  Boolean(billing && GOOGLE_PLAY_PRODUCT_ID && GOOGLE_PLAY_BASE_PLAN_ID);
const refreshMs = 5 * 60 * 1000;
const offlineMs = 24 * 60 * 60 * 1000;
const lastAttempt = new Map<string, number>();
const inFlight = new Map<string, Promise<AccessGrant | null>>();

async function request(path: string, body?: object) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 22000);
  try {
    const response = await fetch(apiUrl('/api/apps/entitlements/' + path), {
      ...(body && {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(body),
      }),
      signal: controller.signal,
    });
    if (!response.ok) {
      const error = new Error(`Entitlement verification failed (HTTP ${response.status}).`);
      error.name = 'EntitlementRequestError';
      throw error;
    }
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

function validGrant(grant: AccessGrant | null, source: Source): grant is AccessGrant {
  return Boolean(grant?.source === source &&
    (source !== 'google_play' || grant.productId === GOOGLE_PLAY_PRODUCT_ID) &&
    (grant.status === 'active' || grant.status === 'grace_period') &&
    typeof grant.expiresAt === 'number' && Number.isFinite(grant.expiresAt) &&
    grant.expiresAt > Date.now() && Number.isFinite(grant.verifiedAt));
}

function cacheKey(source: Source, androidId: string) {
  return JSON.stringify(['@velotv/entitlements/v1', source, API_URL, androidId,
    ...(source === 'google_play' ? [GOOGLE_PLAY_PRODUCT_ID, GOOGLE_PLAY_BASE_PLAN_ID] : [])]);
}

async function store(key: string, grant: AccessGrant | null) {
  await (grant ? AsyncStorage.setItem(key, JSON.stringify(grant)) : AsyncStorage.removeItem(key))
    .catch(() => undefined);
}

async function ownedTokens(): Promise<string[]> {
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      billing!.ownedTokens(GOOGLE_PLAY_PRODUCT_ID),
      new Promise<never>((_, reject) => {
        timeout = setTimeout(() => reject(new Error('Google Play did not respond.')), 8000);
      }),
    ]);
  } finally {
    clearTimeout(timeout);
  }
}

async function verifyTokens(androidId: string, tokens: string[]): Promise<AccessGrant | null> {
  for (const purchase_token of tokens) {
    const {grant} = await request('google-play', {android_id: androidId, purchase_token});
    if (validGrant(grant, 'google_play')) return grant;
  }
  return null;
}

export async function loadStandaloneGrant(source: Source, force = false): Promise<AccessGrant | null> {
  if (source === 'google_play' && !isPlayConfigured) return null;
  const {androidId} = await loadProviderIdentity();
  if (!androidId) return null;
  const key = cacheKey(source, androidId);
  const existing = inFlight.get(key);
  if (existing) {
    if (!force) return existing;
    await existing.catch(() => null);
  }
  let cached: AccessGrant | null = null;
  try {
    const raw = await AsyncStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : null;
    if (validGrant(parsed, source) && Date.now() - parsed.verifiedAt < offlineMs) cached = parsed;
  } catch {}
  if (!force && Date.now() - (lastAttempt.get(key) ?? 0) < refreshMs) return cached;
  lastAttempt.set(key, Date.now());
  const job = (async () => {
    try {
      const candidate = source === 'trial'
        ? (await request('trial', {android_id: androidId})).grant
        : await verifyTokens(androidId, await ownedTokens());
      const grant = validGrant(candidate, source) ? candidate : null;
      await store(key, grant);
      return grant;
    } catch (error) {
      if (force) throw error;
      return cached;
    }
  })();
  inFlight.set(key, job);
  try { return await job; } finally {
    if (inFlight.get(key) === job) inFlight.delete(key);
  }
}

export async function purchaseMonthlySubscription(): Promise<AccessGrant | null> {
  if (!isPlayConfigured || !billing) throw new Error('Google Play is not configured.');
  const {androidId} = await loadProviderIdentity();
  if (!androidId) throw new Error('Android ID is unavailable.');
  const settings = await request('google-play');
  if (settings.productId !== GOOGLE_PLAY_PRODUCT_ID || settings.basePlanId !== GOOGLE_PLAY_BASE_PLAN_ID) {
    throw new Error('Google Play settings do not match the server.');
  }
  const tokens = await billing.buy(GOOGLE_PLAY_PRODUCT_ID, GOOGLE_PLAY_BASE_PLAN_ID, androidId);
  const grant = await verifyTokens(androidId, tokens);
  if (grant) {
    const key = cacheKey('google_play', androidId);
    await store(key, grant);
    lastAttempt.set(key, Date.now());
  }
  return grant;
}
