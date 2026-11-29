import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
// Requires a local preview, Chrome/Chromium and pdfinfo; never runs against production.
const origin = process.env.CV_QA_ORIGIN || 'http://127.0.0.1:5181';
assert(['127.0.0.1', 'localhost'].includes(new URL(origin).hostname), 'Use a local test site');
const dir = mkdtempSync(join(tmpdir(), 'cv-live-qa-'));
const chrome = spawn(
  process.env.CHROME_BIN || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  [
    '--headless=new',
    '--no-first-run',
    '--no-default-browser-check',
    '--remote-debugging-port=0',
    '--user-data-dir=' + dir,
    'about:blank',
  ],
  { stdio: ['ignore', 'ignore', 'pipe'] },
);
let stderr = '';
chrome.stderr.on('data', (d) => (stderr += d));
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
let ws;
let seq = 0;
const waiting = new Map();
const errors = [];
function send(method, params = {}, sessionId) {
  return new Promise((resolve, reject) => {
    const id = ++seq;
    waiting.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
    setTimeout(() => {
      if (waiting.has(id)) {
        waiting.delete(id);
        reject(new Error('Timeout ' + method));
      }
    }, 15000).unref();
  });
}
try {
  for (let i = 0; i < 100 && !stderr.includes('DevTools listening on'); i++) await pause(100);
  const url = stderr.match(/DevTools listening on (ws:\/\/[^\s]+)/)?.[1];
  if (!url) throw new Error('No debugger endpoint: ' + stderr.slice(-600));
  ws = new WebSocket(url);
  await new Promise((r, j) => {
    ws.onopen = r;
    ws.onerror = j;
  });
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (m.id) {
      const cb = waiting.get(m.id);
      waiting.delete(m.id);
      if (cb) m.error ? cb.reject(m.error) : cb.resolve(m.result);
    }
    if (m.method === 'Fetch.requestPaused') {
      const { requestId, request } = m.params;
      void send(
        request.method === 'POST' ? 'Fetch.fulfillRequest' : 'Fetch.continueRequest',
        request.method === 'POST'
          ? {
              requestId,
              responseCode: 200,
              responseHeaders: [{ name: 'Content-Type', value: 'application/json' }],
              body: Buffer.from('{"ok":true}').toString('base64'),
            }
          : { requestId },
        m.sessionId,
      ).catch((e) => errors.push(String(e)));
    }
    if (m.method === 'Runtime.exceptionThrown')
      errors.push(
        m.params.exceptionDetails.text +
          ': ' +
          (m.params.exceptionDetails.exception?.description ?? ''),
      );
  };
  const fixtures = JSON.parse(readFileSync('.sites-runtime/pagination-fixtures.json', 'utf8'));
  const results = [];
  for (const mobile of [false, true])
    for (const fixture of fixtures) {
      const { browserContextId } = await send('Target.createBrowserContext');
      const { targetId } = await send('Target.createTarget', {
        url: 'about:blank',
        browserContextId,
      });
      const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
      await send('Page.enable', {}, sessionId);
      await send('Runtime.enable', {}, sessionId);
      await send('Fetch.enable', { patterns: [{ urlPattern: '*/api/*' }] }, sessionId);
      await send(
        'Emulation.setDeviceMetricsOverride',
        { width: mobile ? 390 : 1440, height: mobile ? 844 : 1000, deviceScaleFactor: 1, mobile },
        sessionId,
      );
      await send(
        'Page.addScriptToEvaluateOnNewDocument',
        {
          source: `localStorage.setItem('cv-builder:profile',${JSON.stringify(JSON.stringify(fixture.p))});window.__fitWrites=[];const old=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='cv-builder:profile'){try{const x=JSON.parse(v);window.__fitWrites.push((x.profile||x).design);}catch{}}return old.call(this,k,v);};`,
        },
        sessionId,
      );
      await send('Page.navigate', { url: origin + '/#design' }, sessionId);
      await pause(4200);
      const read = async (expression) =>
        (await send('Runtime.evaluate', { expression, returnByValue: true }, sessionId)).result
          .value;
      const badges = () =>
        read(
          `[...document.querySelectorAll('.pv-page-count')].map(x=>Number(x.dataset.pageCount))`,
        );
      const profile = await read(
        `(()=>{const x=JSON.parse(localStorage.getItem('cv-builder:profile'));return x.profile||x;})()`,
      );
      assert.deepEqual(profile.experience, fixture.p.experience, 'Fitting must preserve facts');
      const row = { mobile, count: fixture.count, cvLang: fixture.cvLang, design: profile.design };
      const printed = await send(
        'Page.printToPDF',
        { preferCSSPageSize: true, printBackground: true, displayHeaderFooter: false },
        sessionId,
      );
      const pdfPath = `.sites-runtime/pagination-${mobile ? 'phone' : 'desktop'}-${fixture.cvLang}-${fixture.count}.pdf`;
      writeFileSync(pdfPath, Buffer.from(printed.data, 'base64'));
      row.pdfPages = Number(
        execFileSync('pdfinfo', [pdfPath], { encoding: 'utf8' }).match(/Pages:\s+(\d+)/)[1],
      );
      row.badges = await badges();
      assert(row.badges.length, 'Page count badge is mounted');
      assert(
        row.badges.every((n) => n === row.pdfPages),
        `Badge ${row.badges} must match ${row.pdfPages} PDF pages`,
      );
      // Exercise reading vs A4, hidden question panel, and crossing the mobile breakpoint.
      if (mobile) {
        await read(`document.querySelectorAll('.mobile-view-tabs button')[1].click()`);
        await pause(250);
        await read(`document.querySelectorAll('.pv-actions > button')[1].click()`);
        await pause(250);
        assert(
          (await badges()).every((n) => n === row.pdfPages),
          'Reading/A4 switch retains the count',
        );
        await read(`document.querySelectorAll('.mobile-view-tabs button')[0].click()`);
        await pause(250);
        assert(
          (await badges()).every((n) => n === row.pdfPages),
          'Hidden phone preview retains the count',
        );
        await send(
          'Emulation.setDeviceMetricsOverride',
          { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false },
          sessionId,
        );
        await pause(350);
        assert(
          (await badges()).every((n) => n === row.pdfPages),
          'Desktop resize retains the count',
        );
        await send(
          'Emulation.setDeviceMetricsOverride',
          { width: 390, height: 844, deviceScaleFactor: 1, mobile: true },
          sessionId,
        );
        await pause(350);
        assert(
          (await badges()).every((n) => n === row.pdfPages),
          'Phone resize retains the count',
        );
      }
      results.push(row);
      console.log(JSON.stringify(row));
      await send('Target.disposeBrowserContext', { browserContextId });
    }
  writeFileSync(
    '.sites-runtime/pagination-results.json',
    JSON.stringify({ results, errors }, null, 2),
  );
  assert.deepEqual(errors, [], 'No runtime errors');
  console.log(
    'PASS physical PDF counts match badges in Hebrew/English, desktop/phone, reading/A4 and resize',
  );
} finally {
  ws?.close();
  chrome.kill('SIGTERM');
}
