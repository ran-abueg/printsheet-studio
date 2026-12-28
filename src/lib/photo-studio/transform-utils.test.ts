import { describe, it, expect } from 'vitest';
import { photoPoint } from './transform-utils';
describe('photo brush transform', () => {
  it('maps an untransformed point unchanged', () => {
    expect(photoPoint(123, 456, { x: 0, y: 0 }, 1, 0, false, false)).toEqual({ x: 123, y: 456 });
  });
  for (const rotation of [-90, 30, 180])
    for (const flipX of [true, false])
      for (const flipY of [true, false]) {
        it(`inverts rotation ${rotation}, horizontal ${flipX}, vertical ${flipY}`, () => {
          const scale = 1.4,
            pan = { x: 0.1, y: -0.2 },
            expected = { x: 234, y: 678 };
          const dx = (expected.x - 450) * scale * (flipX ? -1 : 1),
            dy = (expected.y - 550) * scale * (flipY ? -1 : 1),
            r = (rotation * Math.PI) / 180;
          const x = 450 + pan.x * 900 + dx * Math.cos(r) - dy * Math.sin(r),
            y = 550 + pan.y * 1100 + dx * Math.sin(r) + dy * Math.cos(r);
          const point = photoPoint(x, y, pan, scale, rotation, flipX, flipY);
          expect(point.x).toBeCloseTo(expected.x, 8);
          expect(point.y).toBeCloseTo(expected.y, 8);
        });
      }
});
