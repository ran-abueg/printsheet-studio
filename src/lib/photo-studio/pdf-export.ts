import { PDFDocument, rgb, degrees } from 'pdf-lib';
import { packLayout, mmToPoints, mmToPixels, getCutMarks } from './layout-packer';
import { type Package, type PaperKey, sizes } from './packages';
import { loadImage } from './background-editor';
export async function cropPhoto(source: string, width: number, height: number) {
  const image = await loadImage(source);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const scale = Math.max(width / image.width, height / image.height);
  ctx.drawImage(
    image,
    (width - image.width * scale) / 2,
    (height - image.height * scale) / 2,
    image.width * scale,
    image.height * scale,
  );
  return canvas.toDataURL('image/png');
}
export async function exportPdf(
  source: string,
  pkg: Package,
  paper: PaperKey,
  marks: boolean,
  tight = false,
) {
  const layout = packLayout(pkg, paper, 3, tight ? 0 : 2);
  const pdf = await PDFDocument.create();
  pdf.setTitle(`3RS Studio - ${pkg.name}`);
  pdf.setCreator('3RS Emboss Printing Shop');
  const embedded = new Map();
  for (const item of pkg.items) {
    const size = sizes[item.size];
    embedded.set(
      item.size,
      await pdf.embedPng(await cropPhoto(source, mmToPixels(size.width), mmToPixels(size.height))),
    );
  }
  for (const placements of layout.pages) {
    const page = pdf.addPage([mmToPoints(layout.paper.width), mmToPoints(layout.paper.height)]);
    for (const p of placements) {
      const x = mmToPoints(p.x),
        y = mmToPoints(layout.paper.height - p.y - p.height),
        w = mmToPoints(p.width),
        h = mmToPoints(p.height);
      page.drawImage(
        embedded.get(p.size),
        p.rotated
          ? { x: x + w, y, width: h, height: w, rotate: degrees(90) }
          : { x, y, width: w, height: h },
      );
    }
    if (marks)
      for (const mark of getCutMarks(placements))
        page.drawLine({
          start: { x: mmToPoints(mark.x1), y: mmToPoints(layout.paper.height - mark.y1) },
          end: { x: mmToPoints(mark.x2), y: mmToPoints(layout.paper.height - mark.y2) },
          thickness: 0.25,
          color: rgb(0.55, 0.55, 0.55),
        });
  }
  return new Blob([new Uint8Array(await pdf.save())], { type: 'application/pdf' });
}
export function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
