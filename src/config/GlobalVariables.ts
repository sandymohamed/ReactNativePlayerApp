export const API_URL = 'https://velotv-api-production-6ab8a9d5.up.railway.app/';

export const GOOGLE_PLAY_PRODUCT_ID = 'velotv_monthly_access';
export const GOOGLE_PLAY_BASE_PLAN_ID = 'monthly';

export function apiUrl(path: string): string {
  const base = API_URL.trim().replace(/\/+$/, '');

  if (
    /^http:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?$/.test(base) ||
    base.startsWith('https://') ||
    (__DEV__ && base.startsWith('http://'))
  ) {
    return base + path;
  }

  throw new Error('Configure the HTTPS API_URL in GlobalVariables.ts.');
}