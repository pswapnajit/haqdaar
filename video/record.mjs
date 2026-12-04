// Records the browser demo of the live sites with Playwright (no audio).
// node video/record.mjs  ->  video/raw/*.webm + video/marks.json
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire('/Users/swapnajitpatra/Documents/Experiment/shadowplay/');
const { chromium } = require('playwright-core');
const W = 1440, H = 900;
const exe = process.env.HOME + '/Library/Caches/ms-playwright/chromium-1248/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing';
const browser = await chromium.launch({ executablePath: fs.existsSync(exe) ? exe : undefined, headless: true });
const ctx = await browser.newContext({ viewport: { width: W, height: H }, recordVideo: { dir: 'video/raw', size: { width: W, height: H } } });

await ctx.addInitScript(() => {
  addEventListener('DOMContentLoaded', () => {
    const c = document.createElement('div');
    c.innerHTML = '<svg width="26" height="26" viewBox="0 0 24 24"><path d="M4 2l15 11-6.5 1.2L16 21l-3 1.4-3.6-6.8L4 20z" fill="#111" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>';
    Object.assign(c.style, { position: 'fixed', left: '0', top: '0', zIndex: 2147483647, pointerEvents: 'none', transform: 'translate(-200px,-200px)' });
    document.documentElement.appendChild(c);
    addEventListener('mousemove', (e) => { c.style.transform = `translate(${e.clientX - 4}px,${e.clientY - 2}px)`; }, true);
    addEventListener('mousedown', (e) => {
      const r = document.createElement('div');
      Object.assign(r.style, { position: 'fixed', left: e.clientX - 18 + 'px', top: e.clientY - 18 + 'px', width: '36px', height: '36px', borderRadius: '50%', border: '3px solid #12B48B', zIndex: 2147483646, pointerEvents: 'none', transition: 'transform .45s ease-out, opacity .45s ease-out' });
      document.documentElement.appendChild(r);
      requestAnimationFrame(() => { r.style.transform = 'scale(1.8)'; r.style.opacity = '0'; });
      setTimeout(() => r.remove(), 600);
    }, true);
  });
});
const page = await ctx.newPage();
const t0 = Date.now(); const marks = [];
const mark = (name) => { marks.push({ name, t: (Date.now() - t0) / 1000 }); console.log(name, marks.at(-1).t); };
const sleep = (ms) => page.waitForTimeout(ms);
async function glide(target, ms = 1600) {
  await page.evaluate(async ([target, ms]) => {
    document.documentElement.style.scrollBehavior = 'auto';
    const el = typeof target === 'string' ? document.querySelector(target) : null;
    const to = el ? el.getBoundingClientRect().top + scrollY - 76 : target;
    const from = scrollY, start = performance.now();
    await new Promise((done) => { const step = (n) => { const k = Math.min(1, (n - start) / ms); const e = k < .5 ? 2*k*k : 1 - Math.pow(-2*k + 2, 2) / 2; scrollTo(0, from + (to - from) * e); k < 1 ? requestAnimationFrame(step) : done(); }; requestAnimationFrame(step); });
  }, [target, ms]);
}
async function cursorClick(loc) {
  const b = await loc.boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 12 });
  await sleep(250); await loc.click();
}
await page.goto('https://haqdaar.pages.dev/', { waitUntil: 'networkidle' });
await sleep(800); await page.mouse.move(980, 620); mark('hero');
await sleep(5000);
await glide('#how', 1800); mark('how'); await sleep(5500);
await glide('#assistant', 1800); mark('assistant'); await sleep(2500);
await cursorClick(page.locator('[data-say]').first()); mark('asked');
await glide('.assistant-shell', 1200);
for (let i = 0; i < 4; i++) {
  const allow = page.locator('#agent-app button', { hasText: /^Allow$/ }).first();
  await allow.waitFor({ state: 'visible', timeout: 60000 });
  await sleep(1800); mark('consent' + (i + 1));
  await cursorClick(allow);
}
mark('allowed-all');
await page.waitForFunction(() => document.querySelectorAll('#board .status.ok').length >= 3, null, { timeout: 120000 });
mark('verified'); await sleep(2500);
// scroll the chat to the final answer
await page.evaluate(() => { const sc = [...document.querySelectorAll('#agent-app [data-ns-slot=chat] *')].find(e => e.scrollHeight > e.clientHeight + 20 && getComputedStyle(e).overflowY != 'visible'); if (sc) sc.scrollTo({ top: sc.scrollHeight, behavior: 'smooth' }); });
await sleep(3500); mark('answer');
await glide('#desks', 2000); mark('board'); await sleep(4000);
await glide('#desks .desk-grid', 1500); await sleep(4000);
await glide('#privacy', 1800); mark('receipt'); await sleep(6000);
await page.goto('https://haqdaar-pension.pages.dev/', { waitUntil: 'networkidle' });
await sleep(600); mark('desk'); await sleep(4500);
await glide('#schemes', 1800); await sleep(3000);
await glide('#for-agents', 1800); mark('for-agents'); await sleep(5000);
await page.goto('https://haqdaar.pages.dev/#web', { waitUntil: 'networkidle' });
await sleep(400); await glide('#web', 10); mark('web'); await sleep(4000);
await glide('.cta', 1800); mark('end'); await sleep(4000);
fs.writeFileSync('video/marks.json', JSON.stringify(marks, null, 1));
const v = page.video(); await ctx.close(); await browser.close();
console.log('video', await v.path());
