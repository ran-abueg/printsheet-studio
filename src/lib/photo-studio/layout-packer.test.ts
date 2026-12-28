import { describe, it, expect } from 'vitest';
import { mmToPoints, mmToPixels, inchesToPoints, packLayout, getCutMarks } from './layout-packer';
import { packages, papers, sizes, type PaperKey } from './packages';
import { PDFDocument } from 'pdf-lib';
describe('physical dimensions', () => {
  it('converts exact inches and millimeters to PDF points', () => {
    expect(inchesToPoints(2)).toBe(144);
    expect(mmToPoints(50.8)).toBeCloseTo(144, 10);
    expect(mmToPoints(25.4)).toBe(72);
  });
  it('renders 300 DPI equivalent pixels', () => {
    expect(mmToPixels(50.8)).toBe(600);
    expect(mmToPixels(35)).toBe(413);
    expect(mmToPixels(45)).toBe(531);
  });
  it('creates PDF pages with exact physical dimensions', async () => {
    const pdf = await PDFDocument.create();
    pdf.addPage([mmToPoints(210), mmToPoints(297)]);
    const reloaded = await PDFDocument.load(await pdf.save());
    expect(reloaded.getPage(0).getWidth()).toBeCloseTo(595.27559, 4);
    expect(reloaded.getPage(0).getHeight()).toBeCloseTo(841.88976, 4);
  });
});
describe('print packing', () => {
  it('packs Package 1 into aligned rows with shared cuts in tight mode', () => {
    const { pages } = packLayout(packages[0], 'A4', 3, 0);
    expect(pages).toHaveLength(1);
    const large = pages[0].filter((p) => p.size === '2x2');
    const small = pages[0].filter((p) => p.size === '1x1');
    expect(large).toHaveLength(4);
    expect(small).toHaveLength(8);
    expect(large.every((p) => p.y === 3)).toBe(true);
    expect(small.every((p) => Math.abs(p.y - 53.8) < 0.00001)).toBe(true);
    for (const group of [large, small])
      for (let i = 1; i < group.length; i++)
        expect(group[i].x).toBeCloseTo(group[i - 1].x + group[i - 1].width, 8);
  });
  it('keeps every exact size and prevents overlaps in tight mode for every package', () => {
    for (const pkg of packages) {
      const { pages } = packLayout(pkg, 'A4', 3, 0);
      expect(pages.flat()).toHaveLength(pkg.items.reduce((n, i) => n + i.count, 0));
      for (const page of pages)
        for (const [i, p] of page.entries()) {
          expect(p.width * p.height).toBeCloseTo(sizes[p.size].width * sizes[p.size].height, 6);
          for (const q of page.slice(i + 1))
            expect(
              p.x + p.width <= q.x + 0.00001 ||
                q.x + q.width <= p.x + 0.00001 ||
                p.y + p.height <= q.y + 0.00001 ||
                q.y + q.height <= p.y + 0.00001,
            ).toBe(true);
        }
    }
  });
  it('never places crop marks across a neighboring photo', () => {
    for (const pkg of packages)
      for (const gutter of [0, 2])
        for (const page of packLayout(pkg, 'A4', 3, gutter).pages) {
          const marks = getCutMarks(page);
          expect(marks.length).toBeGreaterThan(0);
          for (const mark of marks)
            for (const p of page)
              expect(
                Math.max(mark.x1, mark.x2) < p.x ||
                  Math.min(mark.x1, mark.x2) > p.x + p.width ||
                  Math.max(mark.y1, mark.y2) < p.y ||
                  Math.min(mark.y1, mark.y2) > p.y + p.height,
              ).toBe(true);
        }
  });
  for (const pkg of packages)
    it(`${pkg.name} fits A4 with all pieces and no overlaps`, () => {
      const result = packLayout(pkg, 'A4');
      expect(result.pages.flat()).toHaveLength(pkg.items.reduce((n, i) => n + i.count, 0));
      for (const page of result.pages) {
        for (const [i, p] of page.entries()) {
          expect(p.x).toBeGreaterThanOrEqual(3);
          expect(p.y).toBeGreaterThanOrEqual(3);
          expect(p.x + p.width).toBeLessThanOrEqual(207.0001);
          expect(p.y + p.height).toBeLessThanOrEqual(294.0001);
          expect(p.width * p.height).toBeCloseTo(sizes[p.size].width * sizes[p.size].height, 5);
          for (const q of page.slice(i + 1))
            expect(
              p.x + p.width + 1.9999 <= q.x ||
                q.x + q.width + 1.9999 <= p.x ||
                p.y + p.height + 1.9999 <= q.y ||
                q.y + q.height + 1.9999 <= p.y,
            ).toBe(true);
        }
      }
    });
  it('paginates smaller sheets without shrinking photos', () => {
    const result = packLayout(packages[0], '4R');
    expect(result.pages.length).toBeGreaterThan(1);
    expect(result.pages.flat()).toHaveLength(12);
    expect(
      result.pages
        .flat()
        .filter((p) => p.size === '2x2')
        .every((p) => p.width === 50.8 && p.height === 50.8),
    ).toBe(true);
  });
  it('rejects a print larger than the usable paper', () => {
    expect(() =>
      packLayout(
        packages.find((p) => p.id === '8R')!,
        '5R',
      ),
    ).toThrow('does not fit');
  });
  it('keeps all supported paper boundaries', () => {
    for (const paper of Object.keys(papers) as PaperKey[]) {
      const result = packLayout(packages[2], paper);
      for (const p of result.pages.flat()) {
        expect(p.x + p.width).toBeLessThanOrEqual(papers[paper].width - 3 + 0.0001);
        expect(p.y + p.height).toBeLessThanOrEqual(papers[paper].height - 3 + 0.0001);
      }
    }
  });
});
