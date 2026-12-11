import type { AssetCategory, ObjectTemplate } from '../model/types';

export const CLOUD_NAME: string | undefined = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME || undefined;
export const ASSET_TAG = 'dnd-asset';
export const CATEGORIES: { id: AssetCategory; label: string }[] = [
  { id: 'nature', label: 'Nature' },
  { id: 'buildings', label: 'Buildings' },
  { id: 'props', label: 'Props' },
  { id: 'dungeon', label: 'Dungeon' },
  { id: 'winter', label: 'Winter' },
];

interface ListResource {
  public_id: string;
  version: number;
  format: string;
  width: number;
  height: number;
  context?: { custom?: Record<string, string> };
}

/** Image URL with a transform. Always PNG so SVG uploads draw onto the canvas too. */
export function imageUrl(publicId: string, version: number | string, transform: string): string {
  return `https://res.cloudinary.com/${CLOUD_NAME}/image/upload/${transform}/v${version}/${publicId}.png`;
}

const num = (v: string | undefined, fallback: number) => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : fallback;
};

/**
 * Public, read-only list of everything tagged `dnd-asset`.
 * Requires "Resource list" to be allowed in Cloudinary → Settings → Security.
 */
export async function fetchLibrary(bustCache = false): Promise<ObjectTemplate[]> {
  if (!CLOUD_NAME) throw new Error('VITE_CLOUDINARY_CLOUD_NAME is not set');
  const url = `https://res.cloudinary.com/${CLOUD_NAME}/image/list/${ASSET_TAG}.json${bustCache ? `?t=${Date.now()}` : ''}`;
  const res = await fetch(url);
  if (res.status === 404) return []; // no assets uploaded with this tag yet
  if (!res.ok) {
    throw new Error(
      res.status === 401 || res.status === 403
        ? 'Asset list is blocked: enable "Resource list" in Cloudinary security settings'
        : `Could not load assets (${res.status})`,
    );
  }
  const data = (await res.json()) as { resources?: ListResource[] };
  return (data.resources ?? [])
    .map((r): ObjectTemplate => {
      const c = r.context?.custom ?? {};
      const category = (CATEGORIES.some((x) => x.id === c.category) ? c.category : 'props') as AssetCategory;
      return {
        kind: 'asset',
        name: c.name || r.public_id.split('/').pop() || 'Asset',
        category,
        w: num(c.w, 1),
        h: num(c.h, 1),
        publicId: r.public_id,
        url: imageUrl(r.public_id, r.version, 'c_limit,w_600,h_600'),
        thumbUrl: imageUrl(r.public_id, r.version, 'c_limit,w_120,h_120'),
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}
