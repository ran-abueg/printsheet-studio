import { loadImage } from './background-editor';

export type AttireTemplate = { id: string; name: string; category: string; src: string };
export const attireTemplates: AttireTemplate[] = [
  {
    id: 'photo-black-suit',
    name: 'Black suit & tie',
    category: 'Photographic',
    src: '/attire/photographic/classic-suit.png',
  },
  {
    id: 'photo-navy-tie',
    name: 'Black suit · navy tie',
    category: 'Photographic',
    src: '/attire/photographic/black-suit-navy-tie.png',
  },
  {
    id: 'photo-gold-tie',
    name: 'Three-piece · gold tie',
    category: 'Photographic',
    src: '/attire/photographic/black-suit-gold-tie.png',
  },
];

// Trim transparent padding at runtime so uploaded garments retain their proportions.
const imageCache = new Map<string, Promise<HTMLCanvasElement>>();
export function loadAttireImage(src: string) {
  if (!imageCache.has(src))
    imageCache.set(
      src,
      (async () => {
        const img = await loadImage(src);
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d')!;
        ctx.drawImage(img, 0, 0);
        const pixels = ctx.getImageData(0, 0, img.width, img.height).data;
        let left = img.width,
          top = img.height,
          right = -1,
          bottom = -1;
        for (let y = 0; y < img.height; y++)
          for (let x = 0; x < img.width; x++) {
            if (pixels[(y * img.width + x) * 4 + 3] > 8) {
              left = Math.min(left, x);
              top = Math.min(top, y);
              right = Math.max(right, x);
              bottom = Math.max(bottom, y);
            }
          }
        if (right < left) throw new Error('This attire image is completely transparent.');
        const trimmed = document.createElement('canvas');
        trimmed.width = right - left + 1;
        trimmed.height = bottom - top + 1;
        trimmed
          .getContext('2d')!
          .drawImage(
            canvas,
            left,
            top,
            trimmed.width,
            trimmed.height,
            0,
            0,
            trimmed.width,
            trimmed.height,
          );
        return trimmed;
      })().catch((error) => {
        imageCache.delete(src);
        throw error;
      }),
    );
  return imageCache.get(src)!;
}
export type AttireTransform = {
  x: number;
  y: number;
  scale: number;
  rotation: number;
  flip: boolean;
  flipY?: boolean;
};
export const defaultAttireTransform: AttireTransform = {
  x: 0,
  y: 0,
  scale: 1,
  rotation: 0,
  flip: false,
};
export function applyAttireTransform(
  ctx: CanvasRenderingContext2D,
  t: AttireTransform,
  width: number,
  height: number,
) {
  ctx.translate(width / 2 + t.x * width, height * 0.77 + t.y * height);
  ctx.rotate((t.rotation * Math.PI) / 180);
  ctx.scale(t.scale * (t.flip ? -1 : 1), t.scale * (t.flipY ? -1 : 1));
}
export async function generateAttire(photo: Blob, template: string) {
  const endpoint = process.env.NEXT_PUBLIC_ATTIRE_API;
  if (!endpoint) throw new Error('AI attire adapter is not configured.');
  const body = new FormData();
  body.append('image', photo);
  body.append('template', template);
  const response = await fetch(endpoint, { method: 'POST', body });
  if (!response.ok) throw new Error('Attire service unavailable.');
  return response.blob();
}
