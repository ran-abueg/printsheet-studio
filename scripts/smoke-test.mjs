import { launchBrowser } from './browser.mjs';
import { PDFDocument } from 'pdf-lib';
import fs from 'node:fs/promises';
const browser = await launchBrowser();
const page = await browser.newPage({
  viewport: { width: 1440, height: 1100 },
  deviceScaleFactor: 1,
});
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.goto('http://localhost:3000', { waitUntil: 'networkidle' });
await fs.mkdir('test-results', { recursive: true });
await page.screenshot({ path: 'test-results/desktop.png', fullPage: true });
await page.getByRole('button', { name: /Try a sample photo/ }).click();
await page.getByRole('button', { name: 'Download print-ready PDF', exact: true }).waitFor();
await page.waitForFunction(() => {
  const b = [...document.querySelectorAll('button')].find((b) =>
    b.textContent.includes('Download print-ready PDF'),
  );
  return b && !b.disabled;
});
await page.getByRole('tab', { name: 'Adjust', exact: true }).click();
await page.getByRole('button', { name: 'Auto-enhance', exact: true }).click();
await page.getByRole('tab', { name: 'Attire', exact: true }).click();
await page.getByRole('button', { name: /Black suit & tie/ }).click();
await page.getByRole('button', { name: 'Flip horizontally' }).click();
await page.getByRole('tab', { name: 'Background', exact: true }).click();
await page.getByRole('button', { name: 'Erase', exact: true }).click();
const canvas = page.locator('canvas');
const box = await canvas.boundingBox();
await page.mouse.move(box.x + 30, box.y + 40);
await page.mouse.down();
await page.mouse.move(box.x + 70, box.y + 80, { steps: 10 });
await page.mouse.up();
await page.getByRole('button', { name: 'Undo brush stroke', exact: true }).click();
await page.getByRole('button', { name: 'Redo brush stroke', exact: true }).click();
await page.getByRole('button', { name: 'Light blue background', exact: true }).click();
await page.getByRole('button', { name: /Combo Package A/ }).click();
await page.waitForFunction(() => {
  const b = [...document.querySelectorAll('button')].find((b) =>
    b.textContent.includes('Download print-ready PDF'),
  );
  return b && !b.disabled;
});
const downloadEvent = page.waitForEvent('download');
await page.getByRole('button', { name: 'Download print-ready PDF', exact: true }).click();
const download = await downloadEvent;
await download.saveAs('test-results/print.pdf');
const pdf = await PDFDocument.load(await fs.readFile('test-results/print.pdf'));
if (Math.abs(pdf.getPage(0).getWidth() - 595.27559) > 0.001) throw new Error('Incorrect PDF width');
await page.screenshot({ path: 'test-results/edited.png', fullPage: true });
await page.getByRole('button', { name: /Single prints/ }).click();
await page.getByRole('button', { name: /8R Print/ }).click();
await page.getByRole('combobox', { name: 'Paper size' }).selectOption('4R');
await page
  .getByRole('alert')
  .filter({ hasText: /does not fit/ })
  .waitFor();
await page.getByRole('combobox', { name: 'Paper size' }).selectOption('A4');
await page.setViewportSize({ width: 390, height: 844 });
await page.screenshot({ path: 'test-results/mobile.png', fullPage: true });
const overflow = await page.evaluate(
  () => document.documentElement.scrollWidth > window.innerWidth,
);
if (overflow) throw new Error('Mobile horizontal overflow');
await page.getByRole('button', { name: 'How it works' }).click();
await page.getByRole('dialog').waitFor();
await page.getByRole('button', { name: 'Close help' }).click();
if (errors.length) throw new Error(errors.join('\n'));
console.log(
  'PASS: upload, adjustments, attire, mask undo/redo, package changes, PDF physical size, paper-fit errors, help, and mobile overflow.',
);
await browser.close();
