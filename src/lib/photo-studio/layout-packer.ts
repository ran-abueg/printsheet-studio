import { sizes, papers, type Package, type PaperKey, type SizeKey } from './packages';
export const mmToPoints = (mm: number) => (mm * 72) / 25.4;
export const inchesToPoints = (inches: number) => inches * 72;
export const mmToPixels = (mm: number, dpi = 300) => Math.round((mm * dpi) / 25.4);
export type Placement = {
  x: number;
  y: number;
  width: number;
  height: number;
  size: SizeKey;
  rotated: boolean;
};
export type CutMark = { x1: number; y1: number; x2: number; y2: number };
/** Crop marks stay outside all photos, including neighbors in a zero-gutter layout. */
export function getCutMarks(placements: Placement[]): CutMark[] {
  const marks: CutMark[] = [];
  const seen = new Set<string>();
  for (const p of placements)
    for (const [x, y, dx, dy] of [
      [p.x, p.y, -1, -1],
      [p.x + p.width, p.y, 1, -1],
      [p.x, p.y + p.height, -1, 1],
      [p.x + p.width, p.y + p.height, 1, 1],
    ]) {
      for (const mark of [
        { x1: x + dx * 0.18, y1: y, x2: x + dx, y2: y },
        { x1: x, y1: y + dy * 0.18, x2: x, y2: y + dy },
      ]) {
        const hitsPhoto = placements.some(
          (q) =>
            Math.max(mark.x1, mark.x2) >= q.x - 0.00001 &&
            Math.min(mark.x1, mark.x2) <= q.x + q.width + 0.00001 &&
            Math.max(mark.y1, mark.y2) >= q.y - 0.00001 &&
            Math.min(mark.y1, mark.y2) <= q.y + q.height + 0.00001,
        );
        const key = [mark.x1, mark.y1, mark.x2, mark.y2].map((n) => n.toFixed(4)).join(',');
        if (!hitsPhoto && !seen.has(key)) {
          marks.push(mark);
          seen.add(key);
        }
      }
    }
  return marks;
}
export function packLayout(pkg: Package, paper: PaperKey, margin = 3, gutter = 2) {
  const sheet = papers[paper];
  const pages: Placement[][] = [[]];
  type Rect = { x: number; y: number; width: number; height: number };
  const fresh = (): Rect[] => [
    { x: margin, y: margin, width: sheet.width - 2 * margin, height: sheet.height - 2 * margin },
  ];
  let free = fresh();
  const items = pkg.items
    .flatMap((i) => Array.from({ length: i.count }, () => i.size))
    .sort((a, b) => sizes[b].width * sizes[b].height - sizes[a].width * sizes[a].height);
  for (const size of items) {
    const dim = sizes[size];
    const find = () =>
      free
        .flatMap((r, i) =>
          [false, true].map((rotated) => ({
            i,
            rotated,
            width: rotated ? dim.height : dim.width,
            height: rotated ? dim.width : dim.height,
            r,
          })),
        )
        .filter((o) => o.width <= o.r.width + 0.0001 && o.height <= o.r.height + 0.0001)
        .sort(
          (a, b) =>
            a.r.width * a.r.height -
            a.width * a.height -
            (b.r.width * b.r.height - b.width * b.height),
        )[0];
    let fit = find();
    if (!fit) {
      if (!pages[pages.length - 1].length)
        throw new Error(
          `${sizes[size].label} does not fit on ${paper}. Choose a larger paper size.`,
        );
      pages.push([]);
      free = fresh();
      fit = find();
    }
    if (!fit)
      throw new Error(`${sizes[size].label} does not fit on ${paper}. Choose a larger paper size.`);
    const { r, i, width, height, rotated } = fit;
    free.splice(i, 1);
    pages[pages.length - 1].push({ x: r.x, y: r.y, width, height, size, rotated });
    if (r.width - width > gutter)
      free.push({ x: r.x + width + gutter, y: r.y, width: r.width - width - gutter, height });
    if (r.height - height > gutter)
      free.push({
        x: r.x,
        y: r.y + height + gutter,
        width: r.width,
        height: r.height - height - gutter,
      });
  }
  return { paper: sheet, pages };
}
