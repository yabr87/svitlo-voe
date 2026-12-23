import { chromium } from 'playwright-core';
import { readFile, writeFile, mkdir, rename } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const account = process.env.VOE_ACCOUNT?.trim();
if (!/^\d{4,20}$/.test(account ?? '')) throw Error('Set VOE_ACCOUNT (4–20 digits)');
delete process.env.VOE_ACCOUNT;
const interactive = process.argv.includes('--interactive');
const dir = fileURLToPath(new URL('./private/', import.meta.url));
await mkdir(dir, { recursive: true });
const url = 'https://disconnection.voe.com.ua/';
const script = await readFile(new URL('../android/assets/sync.js', import.meta.url), 'utf8');
const context = await chromium.launchPersistentContext(dir+'profile', {
  channel:'chrome', headless:!interactive, chromiumSandbox:true
});
try {
  const page = context.pages()[0] ?? await context.newPage();
  page.on('response', response => {
    if (response.request().resourceType() !== 'document' || response.frame() !== page.mainFrame()) return;
    const challenge = response.headers()['cf-mitigated'] === 'challenge';
    console.log('Main document HTTP', response.status(), 'Cloudflare challenge:', challenge);
  });
  await page.goto(url, { waitUntil:'domcontentloaded', timeout:30000 });
  const deadline = Date.now() + (interactive ? 180000 : 45000);
  let warned = false;
  while (Date.now() < deadline) {
    if (new URL(page.url()).origin !== new URL(url).origin) throw Error('Unexpected origin');
    const ready = await page.locator('#gpvValue').count();
    if (!ready) {
      if (!warned) console.log('Waiting for official form. If prompted, complete verification in Chrome.');
      warned = true;
    } else {
      const result = await page.evaluate(script.replace('__SVITLO_ACCOUNT_JSON__', JSON.stringify(account)));
      if (result.error) throw Error('Form returned an error');
      if (result.ok) {
        const {emergency, noActiveOutages} = result.data;
        const queue = result.data.queue.match(/\b[1-6]\.[12]\b/)?.[0] ?? null;
        const days = result.data.days.map(({label,periods}) => {
          const date = label.match(/\b\d{1,2}\.\d{2}\b/)?.[0];
          if (!date) throw Error("Invalid date");
          return {label:date, periods:periods.map(({start,end,code})=>({start,end,code}))};
        });
        if (!days.length && !emergency && !noActiveOutages) throw Error('Incomplete schedule');
        const output = JSON.stringify({checkedAt:new Date().toISOString(), queue, emergency, noActiveOutages, days},null,2);
        if (output.includes(account)) throw Error('Account found in response');
        await writeFile(dir+'schedule.tmp', output);
        await rename(dir+'schedule.tmp', dir+'schedule.json');
        console.log('Saved schedule. Days:',days.length);
        break;
      }
    }
    await page.waitForTimeout(1000);
  }
  if (Date.now() >= deadline) {
    const title = await page.title();
    console.log('Verification title:', /just a moment|security verification|перевірка безпеки/i.test(title),
      'Account field:', await page.locator('#gpvValue').count(),
      'Form:', await page.locator('#gpvForm').count());
    throw Error('Timed out');
  }
} catch {
  console.error('No verified result. Previous file preserved. Try node worker/run.mjs --interactive locally.');
  process.exitCode=1;
} finally {
  await context.close();
}
