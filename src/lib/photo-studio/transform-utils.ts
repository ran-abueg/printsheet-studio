/** Invert the photo transform for accurate brush coordinates after rotating or flipping. */
export function photoPoint(
  x: number,
  y: number,
  pan: { x: number; y: number },
  scale: number,
  rotation: number,
  flipX: boolean,
  flipY: boolean,
) {
  const dx = x - 450 - pan.x * 900,
    dy = y - 550 - pan.y * 1100;
  const angle = (rotation * Math.PI) / 180,
    c = Math.cos(angle),
    s = Math.sin(angle);
  return {
    x: ((dx * c + dy * s) / scale) * (flipX ? -1 : 1) + 450,
    y: ((-dx * s + dy * c) / scale) * (flipY ? -1 : 1) + 550,
  };
}
