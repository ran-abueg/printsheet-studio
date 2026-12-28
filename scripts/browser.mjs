import { existsSync } from 'node:fs';
import { chromium } from '@playwright/test';
export function launchBrowser() {
  const local =
    'C:/Users/Ranniel/AppData/Local/ms-playwright/chromium-1228/chrome-win64/chrome.exe';
  const executablePath = process.env.CHROME_PATH || (existsSync(local) ? local : undefined);
  return chromium.launch({ headless: true, ...(executablePath ? { executablePath } : {}) });
}
