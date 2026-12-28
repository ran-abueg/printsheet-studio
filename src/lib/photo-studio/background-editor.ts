export async function removePhotoBackground(source: Blob, onProgress: (message: string) => void) {
  const endpoint = process.env.NEXT_PUBLIC_BACKGROUND_API;
  if (endpoint) {
    const body = new FormData();
    body.append('image', source);
    const response = await fetch(endpoint, { method: 'POST', body });
    if (!response.ok) throw new Error('Background service unavailable. Please try again.');
    return response.blob();
  }
  const { removeBackground } = await import('@imgly/background-removal');
  return removeBackground(source, {
    device: 'cpu',
    model: 'isnet_quint8',
    progress: (key, current, total) =>
      onProgress(
        total
          ? `Preparing background tools · ${Math.round((current / total) * 100)}%`
          : 'Removing background…',
      ),
  });
}
export const loadImage = (src: string): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () =>
      reject(new Error('This image could not be opened. Try another JPG, PNG, or WEBP.'));
    image.src = src;
  });
export function brushMask(
  mask: HTMLCanvasElement,
  x: number,
  y: number,
  radius: number,
  restore: boolean,
) {
  const ctx = mask.getContext('2d')!;
  ctx.globalCompositeOperation = restore ? 'source-over' : 'destination-out';
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
}
export async function validatePhoto(file: File) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type))
    throw new Error('Please choose a JPG, PNG, or WEBP image.');
  if (file.size > 20 * 1024 * 1024) throw new Error('Please choose an image smaller than 20 MB.');
  const url = URL.createObjectURL(file);
  try {
    const image = await loadImage(url);
    if (image.width * image.height > 40000000)
      throw new Error('Please use an image smaller than 40 megapixels.');
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}
