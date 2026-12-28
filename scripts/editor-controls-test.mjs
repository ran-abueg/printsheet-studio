import { launchBrowser } from './browser.mjs';
import { PDFDocument, PDFName, PDFArray, PDFRawStream } from 'pdf-lib';
import { inflateSync } from 'node:zlib';
import fs from 'node:fs/promises';
const browser = await launchBrowser();
const page = await browser.newPage({ viewport: { width: 1440, height: 1100 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
const ready = () =>
  page.waitForFunction(() => {
    const b = [...document.querySelectorAll('button')].find((b) =>
      b.textContent.includes('Download print-ready PDF'),
    );
    return b && !b.disabled;
  });
const pixels = () => page.locator('canvas').evaluate((c) => c.toDataURL());
async function drag(locator, dx, dy) {
  const r = await locator.boundingBox();
  if (!r) throw new Error('Missing handle');
  await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
  await page.mouse.down();
  await page.mouse.move(r.x + r.width / 2 + dx, r.y + r.height / 2 + dy, { steps: 12 });
  await page.mouse.up();
}
try {
  await page.goto('http://localhost:3000', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /Try a sample photo/ }).click();
  await ready();
  const original = await pixels();
  await page.getByRole('tab', { name: 'Attire', exact: true }).click();
  for (const name of [/navy tie/, /gold tie/]) {
    await page.getByRole('button', { name }).click();
    await ready();
    if ((await pixels()) === original) throw new Error('GitHub attire did not render');
    await page.getByRole('button', { name: 'Delete attire', exact: true }).click();
    await ready();
  }
  await page.getByRole('button', { name: /Black suit & tie/ }).click();
  await ready();
  if ((await pixels()) === original) throw new Error('Attire was not applied');
  await drag(page.getByRole('button', { name: 'Resize attire top-right', exact: true }), -35, 20);
  if (Number(await page.getByLabel('Scale', { exact: true }).inputValue()) >= 1)
    throw new Error('Mouse resize did not change attire scale');
  await drag(page.getByRole('button', { name: 'Rotate attire', exact: true }), 55, 15);
  if (Math.abs(Number(await page.getByLabel('Rotation', { exact: true }).inputValue())) < 5)
    throw new Error('Mouse rotation did not change attire');
  await page.getByRole('button', { name: 'Flip selection horizontally' }).click();
  await page.getByRole('button', { name: 'Flip selection vertically' }).click();
  await page.getByRole('button', { name: 'Flip selection vertically' }).click();
  await page.screenshot({ path: 'test-results/attire-handles.png', fullPage: true });
  await page.getByRole('button', { name: 'Delete attire', exact: true }).click();
  await ready();
  if ((await pixels()) !== original)
    throw new Error('Deleting attire changed the underlying photo');
  await page.getByRole('button', { name: 'Photo', exact: true }).click();
  await drag(
    page.getByRole('button', { name: 'Resize photo bottom-right', exact: true }),
    -25,
    -25,
  );
  if (Number(await page.getByLabel('Zoom', { exact: true }).inputValue()) >= 1)
    throw new Error('Mouse resize did not change photo scale');
  await drag(page.getByRole('button', { name: 'Rotate photo', exact: true }), 45, 15);
  if (Math.abs(Number(await page.getByLabel('Photo rotation', { exact: true }).inputValue())) < 5)
    throw new Error('Mouse rotation did not change photo');
  await page.getByRole('button', { name: 'Flip selection horizontally' }).click();
  await ready();
  if ((await pixels()) === original) throw new Error('Photo transform not rendered');
  await page.getByRole('checkbox', { name: /Tight layout/ }).check();
  await ready();
  const rects = await page.locator('.sheet-photo').evaluateAll((items) =>
    items.map((e) => ({
      x: e.offsetLeft,
      y: e.offsetTop,
      w: e.getBoundingClientRect().width,
      h: e.getBoundingClientRect().height,
    })),
  );
  if (rects.length !== 12) throw new Error('Wrong tight piece count');
  const firstRow = rects.slice(0, 4);
  if (!firstRow.every((r) => r.y === firstRow[0].y))
    throw new Error('Tight photos do not share a row');
  for (let i = 1; i < 4; i++)
    if (Math.abs(firstRow[i].x - firstRow[i - 1].x - firstRow[i - 1].w) > 1)
      throw new Error('Preview still has gutters');
  const event = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download print-ready PDF', exact: true }).click();
  const download = await event;
  await download.saveAs('test-results/tight-print.pdf');
  const doc = await PDFDocument.load(await fs.readFile('test-results/tight-print.pdf'));
  const contents = doc.getPage(0).node.lookup(PDFName.of('Contents'), PDFArray);
  let operations = '';
  for (let i = 0; i < contents.size(); i++) {
    const stream = contents.lookup(i, PDFRawStream);
    operations += inflateSync(stream.getContents()).toString();
  }
  if (!operations.includes('144 0 0 144')) throw new Error('PDF lost exact 2-inch sizing');
  await page.getByRole('tab', { name: 'Attire', exact: true }).click();
  const file = await fs.readFile('public/attire/photographic/classic-suit.png');
  await page
    .locator('input[multiple]')
    .setInputFiles([{ name: 'Studio photographic suit.png', mimeType: 'image/png', buffer: file }]);
  await page.getByRole('button', { name: /Studio photographic suit/ }).waitFor();
  await page.reload({ waitUntil: 'networkidle' });
  await page.getByRole('tab', { name: 'Attire', exact: true }).click();
  await page.getByRole('button', { name: /Studio photographic suit/ }).waitFor();
  await page.getByRole('button', { name: /Try a sample photo/ }).click();
  await ready();
  await page.getByRole('button', { name: /Black suit & tie/ }).click();
  await ready();
  await page.getByRole('checkbox', { name: /Tight layout/ }).check();
  await ready();
  await page.screenshot({ path: 'test-results/tight-and-photo-attire.png', fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: 'test-results/controls-mobile.png', fullPage: true });
  if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth))
    throw new Error('Mobile overflow');
  if (errors.length) throw new Error(errors.join('\n'));
  console.log(
    'PASS: photographic attire, mouse resize/rotation/flip, non-destructive delete, zero-gap preview and exact-size PDF, persistent attire imports, mobile sizing.',
  );
} finally {
  await browser.close();
}
