/**
 * End-to-end check of offline support and the app lock against a production build.
 *   npm run build && npm run preview   (serves http://localhost:4173, in another terminal)
 *   CHROME_PATH=/path/to/chrome npm run e2e
 * Uses sample data only. Never uses real credentials.
 */
import puppeteer from 'puppeteer-core';

const BASE = process.env.E2E_URL ?? 'http://localhost:4173';
const CHROME = process.env.CHROME_PATH ?? '/usr/bin/google-chrome';
const PASS = 'correct horse battery';
let failures = 0;
const check = (ok, msg) => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${msg}`);
  if (!ok) failures++;
};
const text = (page) => page.evaluate(() => document.body.innerText);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const clickText = async (page, label) => {
  const [el] = await page.$$(`xpath/.//button[contains(., '${label}')]`);
  if (!el) throw new Error(`button "${label}" not found`);
  await el.click();
};
const waitText = (page, s, timeout = 20000) => page.waitForFunction((x) => document.body.innerText.includes(x), { timeout }, s).then(() => true, () => false);

const browser = await puppeteer.launch({ executablePath: CHROME, args: ['--no-sandbox'], headless: true });
try {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));

  // 1. First visit online, load sample data.
  await page.goto(BASE, { waitUntil: 'networkidle0' });
  await clickText(page, 'Use sample data');
  await waitText(page, 'Demo Student');
  await page.waitForFunction(async () => (await navigator.serviceWorker.ready).active?.state === 'activated', { timeout: 10000 });
  await page.reload({ waitUntil: 'networkidle0' });
  check(await page.evaluate(() => !!navigator.serviceWorker.controller), 'service worker controls the page');

  // 2. Offline reload: shell and data come from the device.
  await page.setOfflineMode(true);
  await page.reload({ waitUntil: 'domcontentloaded' });
  check(await waitText(page, 'Demo Student', 10000), 'dashboard loads offline with cached data');
  check((await text(page)).includes('Offline'), 'offline indicator is shown');
  for (const route of ['/attendance', '/timetable', '/calendar', '/marks', '/exams', '/courses', '/assignments', '/notifications', '/settings']) {
    await page.goto(BASE + route, { waitUntil: 'domcontentloaded' });
    await sleep(400);
    const t = await text(page);
    check(!t.includes('Connect VTOP') && t.length > 200, `${route} renders offline`);
  }
  await page.goto(BASE + '/attendance', { waitUntil: 'domcontentloaded' });
  check(await waitText(page, 'Operating Systems', 5000), 'attendance data available offline');
  await page.setOfflineMode(false);

  // 3. Turn on the app lock.
  await page.goto(BASE + '/settings', { waitUntil: 'networkidle0' });
  await clickText(page, 'Set up app lock');
  await page.type('input[aria-label="New passphrase"]', PASS);
  await page.type('input[aria-label="Repeat passphrase"]', PASS);
  await clickText(page, 'Turn on app lock');
  check(await waitText(page, 'App lock is on'), 'app lock turns on');
  await sleep(800);

  // 4. Data at rest must be ciphertext.
  const raw = await page.evaluate(
    () =>
      new Promise((resolve) => {
        const req = indexedDB.open('vtop-enhancer');
        req.onsuccess = () => {
          const all = req.result.transaction('kv', 'readonly').objectStore('kv').getAll();
          all.onsuccess = () => resolve(all.result);
        };
      }),
  );
  const rows = raw.filter((r) => r.key !== '__crypto_meta');
  check(rows.length >= 2, `stored documents found (${rows.map((r) => r.key).join(', ')})`);
  check(rows.every((r) => JSON.parse(r.value).enc === 1), 'every stored document is an encrypted blob');
  check(!JSON.stringify(raw).includes('Demo Student') && !JSON.stringify(raw).includes('Operating Systems'), 'IndexedDB contains no plaintext academic data');

  // 5. Reload: lock screen, wrong then right passphrase.
  await page.reload({ waitUntil: 'networkidle0' });
  let t = await text(page);
  check(t.includes('is locked') && !t.includes('Demo Student'), 'reload shows the lock screen and hides data');
  await page.type('#pass', 'wrong passphrase');
  await clickText(page, 'Unlock');
  check(await waitText(page, 'did not unlock'), 'wrong passphrase is rejected');
  await page.type('#pass', PASS);
  await clickText(page, 'Unlock');
  check(await waitText(page, 'Demo Student'), 'correct passphrase unlocks data');

  // 6. Locked and offline.
  await page.setOfflineMode(true);
  await page.reload({ waitUntil: 'domcontentloaded' });
  check(await waitText(page, 'is locked', 5000), 'lock screen works offline');
  await page.type('#pass', PASS);
  await clickText(page, 'Unlock');
  check(await waitText(page, 'Demo Student'), 'unlock works offline');
  await page.setOfflineMode(false);

  // 7. Turning the lock off stores plaintext again and stops asking.
  await page.goto(BASE + '/settings', { waitUntil: 'networkidle0' });
  await page.type('#pass', PASS); // full page load → locked again
  await clickText(page, 'Unlock');
  await waitText(page, 'App lock is on');
  await clickText(page, 'Turn off app lock');
  await clickText(page, 'Turn off');
  await sleep(800);
  await page.reload({ waitUntil: 'networkidle0' });
  t = await text(page);
  check(!t.includes('is locked') && t.includes('Not encrypted'), 'disabling the lock returns to unencrypted storage');

  check(errors.length === 0, `no page errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
} finally {
  await browser.close();
}
console.log(failures ? `\n${failures} check(s) failed` : '\nAll checks passed');
process.exit(failures ? 1 : 0);
