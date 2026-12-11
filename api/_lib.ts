// Shared server-side logic for the admin API. Used by the Vercel functions in
// this folder and by the Vite dev-server middleware (vite.config.ts), so the
// admin page also works with plain `npm run dev`.
// Files starting with "_" are not exposed as routes by Vercel.
import { createHash, timingSafeEqual } from 'node:crypto';

export const ASSET_FOLDER = 'dnd-map-assets';
export const ASSET_TAG = 'dnd-asset';
export const CATEGORIES = ['nature', 'buildings', 'props', 'dungeon', 'winter'] as const;

export interface ServerEnv {
  CLOUDINARY_CLOUD_NAME?: string;
  CLOUDINARY_API_KEY?: string;
  CLOUDINARY_API_SECRET?: string;
  ADMIN_PASSWORD?: string;
}

export interface ApiResult {
  status: number;
  json: unknown;
}

/** Cloudinary signature: params sorted by key, joined as k=v&k=v, secret appended, SHA-1 hex. */
export function signParams(params: Record<string, string | number>, apiSecret: string): string {
  const toSign = Object.keys(params)
    .filter((k) => params[k] !== '' && params[k] !== undefined)
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join('&');
  return createHash('sha1').update(toSign + apiSecret).digest('hex');
}

export function passwordMatches(given: unknown, expected: string | undefined): boolean {
  if (!expected || typeof given !== 'string') return false;
  // Hash both so lengths match for timingSafeEqual.
  const a = createHash('sha256').update(given).digest();
  const b = createHash('sha256').update(expected).digest();
  return timingSafeEqual(a, b);
}

/** Escape a value for Cloudinary's context string (key=value|key=value). */
function ctxEscape(v: string): string {
  return v.replace(/([=|\\])/g, '\\$1');
}

export function buildContext(meta: { name: string; category: string; w: number; h: number }): string {
  return [
    `name=${ctxEscape(meta.name)}`,
    `category=${ctxEscape(meta.category)}`,
    `w=${meta.w}`,
    `h=${meta.h}`,
  ].join('|');
}

function missingConfig(env: ServerEnv): string | null {
  const missing = (['CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET', 'ADMIN_PASSWORD'] as const)
    .filter((k) => !env[k]);
  return missing.length ? `Server is missing env vars: ${missing.join(', ')}` : null;
}

function clampSize(v: unknown): number {
  const n = Number(v);
  if (!Number.isFinite(n)) return 1;
  return Math.min(20, Math.max(0.5, Math.round(n * 2) / 2));
}

/**
 * POST /api/sign-upload
 * body: { password, verifyOnly?, name, category, w, h }
 * Returns the fields the browser must send with its direct upload to Cloudinary.
 */
export function handleSignUpload(body: any, env: ServerEnv): ApiResult {
  const cfgErr = missingConfig(env);
  if (cfgErr) return { status: 500, json: { error: cfgErr } };
  if (!passwordMatches(body?.password, env.ADMIN_PASSWORD)) {
    return { status: 401, json: { error: 'Wrong password' } };
  }
  if (body?.verifyOnly) return { status: 200, json: { ok: true } };

  const name = String(body?.name ?? '').trim().slice(0, 60);
  const category = String(body?.category ?? '');
  if (!name) return { status: 400, json: { error: 'Name is required' } };
  if (!(CATEGORIES as readonly string[]).includes(category)) {
    return { status: 400, json: { error: 'Invalid category' } };
  }

  const params = {
    context: buildContext({ name, category, w: clampSize(body?.w), h: clampSize(body?.h) }),
    folder: ASSET_FOLDER,
    tags: ASSET_TAG,
    timestamp: Math.floor(Date.now() / 1000),
  };
  return {
    status: 200,
    json: {
      ...params,
      signature: signParams(params, env.CLOUDINARY_API_SECRET!),
      api_key: env.CLOUDINARY_API_KEY,
      cloud_name: env.CLOUDINARY_CLOUD_NAME,
    },
  };
}

/** POST /api/delete-asset  body: { password, publicId } */
export async function handleDeleteAsset(body: any, env: ServerEnv): Promise<ApiResult> {
  const cfgErr = missingConfig(env);
  if (cfgErr) return { status: 500, json: { error: cfgErr } };
  if (!passwordMatches(body?.password, env.ADMIN_PASSWORD)) {
    return { status: 401, json: { error: 'Wrong password' } };
  }
  const publicId = String(body?.publicId ?? '');
  // Only allow deleting assets inside our folder.
  if (!publicId.startsWith(ASSET_FOLDER + '/')) {
    return { status: 400, json: { error: 'Invalid asset id' } };
  }
  const params = { invalidate: 'true', public_id: publicId, timestamp: Math.floor(Date.now() / 1000) };
  const form = new URLSearchParams({
    ...Object.fromEntries(Object.entries(params).map(([k, v]) => [k, String(v)])),
    api_key: env.CLOUDINARY_API_KEY!,
    signature: signParams(params, env.CLOUDINARY_API_SECRET!),
  });
  const res = await fetch(`https://api.cloudinary.com/v1_1/${env.CLOUDINARY_CLOUD_NAME}/image/destroy`, {
    method: 'POST',
    body: form,
  });
  const data: any = await res.json().catch(() => ({}));
  if (!res.ok || (data.result !== 'ok' && data.result !== 'not found')) {
    return { status: 502, json: { error: data?.error?.message ?? 'Cloudinary delete failed', detail: data } };
  }
  return { status: 200, json: { ok: true, result: data.result } };
}
