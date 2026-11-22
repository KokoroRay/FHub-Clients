import { Config } from '../constants/config';

/**
 * Resolve persisted media paths against the API, matching Web FE mediaUtils.ts
 */
export function normalizeMediaUrl(url?: string | null): string {
  if (!url || !url.trim()) return '';
  let path = url.trim();
  if (/^(blob:|data:|file:)/i.test(path)) return path;

  path = path.replace(
    /^https?:\/\/(?:localhost|127\.0\.0\.1):(?:5004|5121)\/(?:api\/content\/media\/|storage\/)?/i,
    '/api/content/media/'
  );
  path = path.replace(/^\/storage\//, '/api/content/media/');
  path = path.replace(
    /^https?:\/\/(?:www\.|ops\.|admin\.|api\.)?fhub\.com\.vn(\/api\/content\/media\/)/i,
    '$1'
  );

  if (/^https?:\/\//i.test(path)) return path;

  if (!path.startsWith('/')) {
    path = '/' + path;
  }
  if (!path.startsWith('/api/content/media/')) {
    path = '/api/content/media' + path;
  }

  const base = (Config.gatewayUrl || 'https://api.fhub.com.vn')
    .trim()
    .replace(/\/+$/, '')
    .replace(/\/api$/, '');
  return base + path;
}
