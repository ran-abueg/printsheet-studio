import { launchBrowser } from './browser.mjs';
const browser = await launchBrowser();
const page = await browser.newPage();
page.on('console', (m) => {
  if (m.type() === 'error') console.log('Browser:', m.text());
});
await page.goto('http://localhost:3000', { waitUntil: 'networkidle' });
await page.getByRole('button', { name: /Try a sample photo/ }).click();
await page.waitForFunction(() => !!document.querySelector('canvas'));
await page.getByRole('button', { name: /Remove background/ }).click();
try {
  await page.waitForFunction(
    () => !document.querySelector('.busy-overlay'),
    {},
    { timeout: 240000 },
  );
  const error = await page
    .locator('.error-toast')
    .textContent()
    .catch(() => null);
  if (error) throw new Error(error);
  await page.getByRole('button', { name: 'Transparent background', exact: true }).click();
  await page.waitForTimeout(1000);
  const count = await page.locator('canvas').evaluate((c) => {
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let transparent = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i] < 128) transparent++;
    return transparent;
  });
  if (count < 10000) throw new Error('No meaningful transparent background detected');
  await page.screenshot({ path: 'test-results/background-removed.png', fullPage: true });
  console.log('PASS: local model removes background; transparent pixels:', count);
} finally {
  await browser.close();
}
