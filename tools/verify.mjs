import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { runInNewContext } from 'node:vm';
import { fixedHTML } from './history.mjs';
import { offlineHTML } from './offline.mjs';
import { isAllowedPreviewFile } from './preview.mjs';
import { validateDirectoryNames } from './directory-names.mjs';

const { messages, detectLanguage } = createRequire(import.meta.url)('../locales.js');
const calc = createRequire(import.meta.url)('../calc.js');
const read = file => readFileSync(file, 'utf8').replaceAll('\r\n', '\n');

test('manual update instructions require a visible update control', () => {
  const page = read('index.html');
  assert.match(page, /id="update"[^>]*hidden[^>]*>[^<]*<\/button>\s*<p data-text="browserUpdates"/);
  assert.match(read('style.css'), /#update\[hidden\]\s*\{\s*display:\s*none/);
  assert.match(page, /id="offline"[\s\S]*?<\/a>\s*<p data-text="downloadHelp"/);
  assert.doesNotMatch(read('offline.html'), /data-text="(?:updates|browserUpdates|downloadHelp)"/);
});

test('(A)-class PH-only single English language, complete labels and fallback (R127)', () => {
  assert.deepEqual(Object.keys(messages), ['en']);
  const t = messages.en;
  for (const [, field] of read('index.html').matchAll(/data-text="([^"]+)"/g)) {
    assert.ok(t[field]?.trim(), 'Missing label for data-text=' + field);
  }
  assert.equal(detectLanguage(['en-PH', 'tl-PH']), 'en');
  assert.equal(detectLanguage(['zh-TW', 'en']), 'en');
  assert.equal(detectLanguage(['pl-PL']), 'en');
  assert.equal(detectLanguage([], 'en-US'), 'en');
  assert.doesNotMatch(read('index.html'), /<select\b[^>]*id="language"/i);
});

test('LAW_META completeness and reviewDue yellow banner logic (R130)', () => {
  assert.equal(calc.LAW_META.region, 'PH');
  assert.ok(calc.LAW_META.taxYear);
  assert.match(calc.LAW_META.effectiveFrom, /^\d{4}-\d{2}-\d{2}$/);
  assert.match(calc.LAW_META.reviewDue, /^\d{4}-\d{2}-\d{2}$/);
  assert.ok(calc.LAW_META.authority);
  assert.match(calc.LAW_META.officialUrl, /^https:\/\//);

  assert.equal(calc.isLawReviewDue(new Date('2026-12-27T00:00:00Z')), false);
  assert.equal(calc.isLawReviewDue(new Date('2027-01-15T00:00:00Z')), false);
  assert.equal(calc.isLawReviewDue(new Date('2027-01-16T00:00:00Z')), true);
  assert.equal(calc.LAW_META.reviewDue, '2027-01-15');
  assert.match(read('index.html'), /<html\b[^>]*data-region="PH"/);
});

test('RA 7641 22.5-day formula exact centavos conservation, 6-month rule, Date.UTC, and exemptions', () => {
  // Standard monthly 35,000 PHP, factor 313/12, age 60, 12y 7m -> 13 credited years
  const r1 = calc.calculateRetirementPay({
    payType: 'monthly',
    salaryPhp: 35000,
    factorKey: '313',
    age: 60,
    tenureMode: 'years',
    years: 12,
    months: 7
  });
  assert.equal(r1.dailyCentavos, Math.round((3500000 * 12) / 313)); // 134185 centavos = PHP 1,341.85
  assert.equal(r1.creditedYears, 13);
  assert.equal(r1.roundedUpBySixMonths, true);
  assert.equal(r1.statutoryEligible, true);
  assert.equal(r1.birTaxExempt, true);
  assert.equal(r1.base15Centavos + r1.sil5Centavos + r1.thirteenth25Centavos, r1.statutoryTotalCentavos);
  assert.equal(r1.statutoryTotalCentavos, Math.round((r1.dailyCentavos * 45 * 13) / 2));

  // Direct daily rate 895 PHP, 8y 6m -> 9 credited years, odd product tests centavo rounding
  const rDaily = calc.calculateRetirementPay({
    payType: 'daily',
    salaryPhp: 895,
    age: 60,
    tenureMode: 'years',
    years: 8,
    months: 6
  });
  assert.equal(rDaily.dailyCentavos, 89500);
  assert.equal(rDaily.creditedYears, 9);
  assert.equal(rDaily.base15Centavos + rDaily.sil5Centavos + rDaily.thirteenth25Centavos, rDaily.statutoryTotalCentavos);

  // Under 5 years actual service (4y 8m): statutoryTotal = 0, reference > 0
  const rShort = calc.calculateRetirementPay({
    payType: 'daily',
    salaryPhp: 1000,
    age: 62,
    tenureMode: 'years',
    years: 4,
    months: 8
  });
  assert.equal(rShort.meetsTenure, false);
  assert.equal(rShort.statutoryEligible, false);
  assert.equal(rShort.statutoryTotalCentavos, 0);
  assert.ok(rShort.referenceTotalCentavos > 0);

  // 5-day week 261/12 factor and compulsory age 65
  const r261 = calc.calculateRetirementPay({
    payType: 'monthly',
    salaryPhp: 45000,
    factorKey: '261',
    age: 65,
    tenureMode: 'years',
    years: 15,
    months: 0
  });
  assert.equal(r261.dailyCentavos, Math.round((4500000 * 12) / 261));
  assert.equal(r261.retirementType, 'compulsory');
  assert.equal(r261.creditedYears, 15);
  assert.equal(r261.base15Centavos + r261.sil5Centavos + r261.thirteenth25Centavos, r261.statutoryTotalCentavos);

  // Underground miner RA 10757 (age 50 optional / 60 compulsory) & small establishment exemption
  const rMiner = calc.calculateRetirementPay({
    payType: 'daily',
    salaryPhp: 1000,
    age: 52,
    years: 6,
    months: 0,
    isMiner: true
  });
  assert.equal(rMiner.statutoryEligible, true);
  assert.equal(rMiner.retirementType, 'optional');

  const rExempt = calc.calculateRetirementPay({
    payType: 'daily',
    salaryPhp: 1000,
    age: 62,
    years: 10,
    months: 0,
    exemptSmall: true
  });
  assert.equal(rExempt.statutoryEligible, false);
  assert.equal(rExempt.statutoryTotalCentavos, 0);

  // Date.UTC month-end clamping & leap year tenure test (corrected via calculator-kit date.tenure)
  const diff = calc.computeServiceDates('2020-02-29', '2025-08-28');
  assert.equal(diff.valid, true);
  assert.equal(diff.years, 5);
  assert.equal(diff.months, 5);
  const diffSix = calc.computeServiceDates('2020-01-31', '2025-07-31');
  assert.equal(diffSix.valid, true);
  assert.equal(diffSix.years, 5);
  assert.equal(diffSix.months, 6);
  const diffLeap = calc.computeServiceDates('2000-02-29', '2005-02-28');
  assert.equal(diffLeap.valid, true);
  assert.equal(diffLeap.years, 5);
  assert.equal(diffLeap.months, 0);
  assert.equal(diffLeap.days, 0);
  const diffMonthEndRoll = calc.computeServiceDates('1999-01-31', '2025-09-30');
  assert.equal(diffMonthEndRoll.valid, true);
  assert.equal(diffMonthEndRoll.years, 26);
  assert.equal(diffMonthEndRoll.months, 8);
  assert.equal(diffMonthEndRoll.days, 0);
  assert.equal(calc.computeServiceDates('2025-06-01', '2024-06-01').valid, false);

  // PH-RETIREMENT-RA7641-P2-001: invalid extra months retract cleanly instead of silently clamping to 11
  for (const badMonths of ['12', 12, '24', '-1', '1.5', '']) {
    const badRes = calc.calculateRetirementPay({
      payType: 'monthly',
      salaryPhp: 35000,
      factorKey: '313',
      age: 60,
      tenureMode: 'years',
      years: 12,
      months: badMonths
    });
    assert.equal(badRes.ok, false, `months=${String(badMonths)} must be rejected`);
    assert.equal(badRes.errorField, 'months');
    assert.equal(badRes.statutoryTotalCentavos, null);
    assert.equal(badRes.actionsAllowed, false);
  }

  // Invalid date order in dates mode retracts cleanly; hidden bad months ignored in dates mode
  const badDates = calc.calculateRetirementPay({
    payType: 'daily',
    salaryPhp: 1000,
    age: 60,
    tenureMode: 'dates',
    hireDate: '2025-06-01',
    retireDate: '2024-06-01'
  });
  assert.equal(badDates.ok, false);
  assert.equal(badDates.actionsAllowed, false);
  assert.equal(badDates.reason, 'end-before-start');

  const datesIgnoresHiddenMonths = calc.calculateRetirementPay({
    payType: 'daily',
    salaryPhp: 1000,
    age: 60,
    tenureMode: 'dates',
    months: '12',
    hireDate: '2020-01-31',
    retireDate: '2025-07-31'
  });
  assert.equal(datesIgnoresHiddenMonths.ok, true);
  assert.equal(datesIgnoresHiddenMonths.creditedYears, 6);

  // Single-repo R236 self-containment & state v1 <-> v2 lossless round-trip
  assert.doesNotMatch(read('calc-kit.js'), /webapp-kit/);
  assert.doesNotMatch(read('calc-descriptor.js'), /webapp-kit/);
  assert.doesNotMatch(read('calc.js'), /webapp-kit/);
  const v1Sample = {
    payType: 'monthly', salaryPhp: 35000, factorKey: '313', age: 60,
    tenureMode: 'years', years: 12, months: 7,
    hireDate: '2013-05-01', retireDate: '2025-12-01',
    isMiner: false, exemptSmall: false, customDays: 22.5,
    employeeName: '', companyName: '', schemaVersion: 1
  };
  assert.equal(calc.isValidStateV1(v1Sample), true);
  const v2Sample = calc.transformV1ToV2(v1Sample);
  assert.equal(calc.isValidStateV2(v2Sample), true);
  const backV1 = calc.projectV2ToV1(v2Sample);
  assert.equal(backV1.lossless, true);
  assert.deepEqual(backV1.v1State, v1Sample);

  // CSV formula-injection guard (R190)
  assert.equal(calc.escapeCsvCell('=SUM(A1:A2)'), "'=SUM(A1:A2)");
  assert.equal(calc.escapeCsvCell('+100'), "'+100");
  assert.equal(calc.escapeCsvCell('Hello, "PH"'), '"Hello, ""PH"""');
});

test('one portable file with same version and full license', () => {
  const html = read('offline.html');
  assert.equal(html, offlineHTML(), 'Rebuild with node tools/offline.mjs');
  assert.ok(html.includes(read('LICENSE').trimEnd()));
  const release = read('version.js').trim().match(/^const RELEASE = '(v(?:\d{3}|[1-9]\d{3,}))';$/)?.[1];
  assert.ok(release, 'Unrecognized version.js');
  assert.ok(html.includes(read('version.js').trim()));
  const homeUrlRe = /^https:\/\/peterkuo\.github\.io\/webApps\/?$/;
  const feedbackUrlRe = /^https:\/\/peterkuo\.github\.io\/webApps\/feedback\/\?/;
  const staticHtml = html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, m => m.slice(0, m.indexOf('>') + 1))
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '');
  const badRefs = [];
  for (const m of staticHtml.matchAll(/<([a-zA-Z][\w:-]*)\b([^>]*)>/g)) {
    const tag = m[1].toLowerCase();
    for (const am of m[2].matchAll(/\b(href|src)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/gi)) {
      const val = (am[2] ?? am[3] ?? am[4] ?? '').trim();
      if (!val || val.startsWith('#') || val.startsWith('data:') || val.startsWith('blob:')) continue;
      if (tag === 'a' && am[1].toLowerCase() === 'href' && (homeUrlRe.test(val) || feedbackUrlRe.test(val))) continue;
      badRefs.push(`${tag}[${am[1]}=${val}]`);
    }
  }
  assert.deepEqual(badRefs, [], 'Unexpected external/local href or src in offline.html');
  assert.doesNotMatch(staticHtml, /google-site-verification/i);
  assert.doesNotMatch(html, /goatcounter/i);
  assert.match(html, /id="moreApps" href="https:\/\/peterkuo\.github\.io\/webApps\/" target="_blank" rel="noopener noreferrer"/);
  assert.ok(html.includes(`id="feedback" href="https://peterkuo.github.io/webApps/feedback/?app=ph-retirement-ra7641&amp;v=${release}&amp;lang=en"`));
  const indexHtml = read('index.html');
  const fbVerMatch = /https:\/\/peterkuo\.github\.io\/webApps\/feedback\/\?[^"'<>]*?(?:\?|&amp;|&)v=(v\d{3,})/.exec(indexHtml);
  if (fbVerMatch) assert.equal(fbVerMatch[1], release, 'feedback ?v= must match version.js (R142)');
  assert.match(indexHtml, /<dialog\b[^>]*aria-labelledby="guide"[\s\S]*?id="moreApps"[\s\S]*?<\/dialog>/);
  assert.doesNotMatch(indexHtml.replace(/<dialog\b[\s\S]*?<\/dialog>/, ''), /id="moreApps"|https:\/\/peterkuo\.github\.io\/webApps\//);
  assert.doesNotMatch(read('style.css'), /@import\b|url\(/i);
  assert.match(indexHtml, /href="\.\/offline\.html" download=/);
});

test('keyboard shortcuts trigger the download link', () => {
  let keydown, calls = 0;
  runInNewContext(read('download.js'), {
    document: {
      addEventListener(type, fn) { if (type === 'keydown') keydown = fn; },
      getElementById(id) { assert.equal(id, 'offline'); return { click() { calls++; } }; }
    }
  });
  for (const [ctrlKey, metaKey] of [[false, true], [true, false], [false, false]]) {
    keydown({ ctrlKey, metaKey, key: 's', cancelable: true, preventDefault() {} });
  }
  assert.equal(calls, 2);
});

test('cache and home screen assets are local', () => {
  const files = new Set();
  const self = { registration: { scope: 'https://example.org/project/' }, addEventListener() {} };
  runInNewContext(read('sw.js') + '\nfor (const f of files) seen.add(f);',
    { self, seen: files, importScripts() {}, RELEASE: 'test' });
  for (const f of files) assert.ok(f.startsWith('./') && existsSync(f), f);
  for (const [, url] of read('index.html').matchAll(/(?:href|src)="(\.\/[^"]+)"/g)) assert.ok(files.has(url), url);
  const manifest = JSON.parse(read('manifest.webmanifest'));
  assert.equal(manifest.scope, './');
  assert.equal(manifest.start_url, './');
  for (const icon of manifest.icons) assert.ok(files.has(icon.src), icon.src);
});

test('Help distinguishes browser and installed updates from fixed offline files', () => {
  const page = read('index.html');
  const file = read('offline.html');
  assert.match(page, /id="update".*data-text="checkUpdate"/);
  assert.match(page, /id="update"[\s\S]*?data-text="browserUpdates"[\s\S]*?id="offline"[\s\S]*?data-text="downloadHelp"/);
  assert.match(file, /data-text="fixedVersion"/);
  assert.doesNotMatch(file, /data-text="updates"|serviceWorker|location\.reload|id="offline"|id="update"|\bfetch\(/);
  for (const t of Object.values(messages)) {
    for (const key of ['checking', 'latest', 'updated', 'updateFailed', 'checkUpdate']) assert.ok(t[key]?.trim());
    assert.ok(t.updates.includes(t.checkUpdate) && t.downloadHelp.includes('HTML'));
    assert.ok(t.updates && t.browserUpdates && t.updates !== t.browserUpdates && t.fixedVersion.includes('HTML'));
  }
  assert.match(page, /<dialog\b(?:(?!<\/dialog>)[\s\S])*id="update"/);
});

test('a download keeps the blank HTML for the displayed release', async () => {
  const file = read('offline.html');
  for (const match of [true, false]) {
    const link = { href: './offline.html' };
    const urls = [];
    runInNewContext(read('version.js') + '\n' + read('download.js'), {
      document: { getElementById: () => link, addEventListener() {} },
      installedMode: true, window: { caches: {} }, navigator: { serviceWorker: { ready: Promise.resolve({ scope: 'https://example.org/app/' }) } },
      caches: {
        match: async (url, options) => {
          assert.equal(options.cacheName, 'webapp:https://example.org/app/:manual');
          return new Response(match ? file : file.replace(read('version.js').trim(), "const RELEASE = 'other';"));
        }
      },
      URL: { createObjectURL(blob) { urls.push(blob); return 'blob:snapshot'; } }
    });
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(link.href, match ? 'blob:snapshot' : './offline.html');
    if (match) assert.equal(await urls[0].text(), file);
  }
});

test('opening and worker replacement keep the installed release until a manual request', async () => {
  const events = {}, calls = [], replies = [];
  let online = 2, installed = 2;
  const version = n => new Response("const RELEASE = 'v00" + n + "';");
  const cache = {
    match: async () => version(installed),
    addAll: async requests => {
      calls.push('install');
      assert.ok(requests.length > 5);
      if (online === 4) throw Error('incomplete download');
      installed = online;
    }
  };
  const self = {
    registration: { scope: 'https://example.org/app/' },
    addEventListener(type, fn) { events[type] = fn; }, skipWaiting() {}, clients: { claim() {} }
  };
  runInNewContext(read('sw.js'), {
    self, Request: class {},
    caches: { open: async () => cache, keys: async () => ['webapp:https://example.org/other/:manual'] },
    fetch: async url => { calls.push(url); return version(online); }
  });
  let ready;
  const event = { waitUntil(p) { ready = p; }, ports: [{ postMessage: n => replies.push(n) }] };
  for (const stage of ['install', 'activate']) {
    events[stage](event);
    await ready;
  }
  assert.deepEqual(calls, []);
  for (online of [2, 3, 4]) {
    events.message({ ...event, data: 'check-and-update' });
    await ready;
  }
  assert.deepEqual(calls, ['./version.js', './version.js', 'install', './version.js', 'install']);
  assert.deepEqual(replies, [2, 3, null]);
  assert.equal(installed, 3);
});

test('only a click checks for updates and work in progress prevents a reload', async () => {
  for (const busy of [false, true]) {
    let checks = 0, reloads = 0;
    const hint = { dataset: { text: "browserUpdates" } };
    const elements = { update: {}, updateStatus: { dataset: {} }, trash: { disabled: !busy }, undo: { disabled: true } };
    const document = {
      documentElement: { lang: 'en' }, visibilityState: 'visible',
      getElementById: id => elements[id],
      querySelector: q => q === '[data-text="browserUpdates"]' ? hint : q === 'dialog' ? { open: true } : null
    };
    const active = {
      postMessage(message, [port]) {
        assert.equal(message, 'check-and-update');
        checks++;
        port.postMessage(10);
      }
    };
    const navigator = { standalone: true, serviceWorker: { controller: active, register: async () => ({}), ready: Promise.resolve({ active }) } };
    runInNewContext(read('site.js'), {
      document, navigator, messages, RELEASE: 'v009', count: busy ? 1 : 0,
      matchLanguage: () => null, URLSearchParams, MessageChannel, setTimeout, clearTimeout,
      location: { protocol: 'https:', search: '', reload: () => reloads++ }
    });
    assert.equal(hint.dataset.text, 'updates');
    assert.equal(hint.textContent, messages.en.updates);
    assert.equal(checks, 0);
    await elements.update.onclick();
    assert.equal(checks, 1);
    assert.equal(reloads, busy ? 0 : 1);
    assert.equal(elements.updateStatus.textContent, messages.en.updated);
  }
});

test('reserve extra space below the top inset', () => {
  assert.match(read('index.html'), /viewport-fit=cover/);
  const css = read('style.css');
  assert.match(css, /calc\(env\(safe-area-inset-top,\s*0px\) \+ var\(--top-gap\)\)/);
  assert.match(css, /--top-gap:\s*[1-9]\d*px/);
});

test('localized public directory names (all 18 languages required)', () => {
  const names = JSON.parse(read('tools/directory-names.json'));
  assert.deepEqual(Object.keys(names).sort(), ['ar', 'bn', 'de', 'en', 'es', 'fr', 'hi', 'id', 'it', 'ja', 'ko', 'pt', 'ru', 'th', 'tr', 'vi', 'zh-CN', 'zh-TW']);
  validateDirectoryNames(names);
});

test('browser launches advance independently from installed windows, including offline retries', async () => {
  const scope = 'https://example.org/app/';
  const events = {}, state = { manual: 1, browser: 1 };
  let online = 2, checks = 0, broken = false;
  const version = n => new Response("const RELEASE = 'v00" + n + "';");
  const mode = key => key.split(':').at(-1);
  const caches = {
    open: async key => ({
      match: async () => version(state[mode(key)]),
      addAll: async () => { if (broken) throw Error('offline'); state[mode(key)] = online; }
    }),
    match: async (file, { cacheName }) => new Response('<head></head><script src="./app.js"></script>' + state[mode(cacheName)])
  };
  const self = { registration: { scope }, addEventListener(k, fn) { events[k] = fn; } };
  runInNewContext(read('sw.js'), {
    self, caches, Request: class {}, Response, URL, setTimeout, clearTimeout,
    fetch: async () => { checks++; return version(online); }
  });
  async function open(search) {
    let result;
    events.fetch({ request: { url: scope + search, mode: 'navigate', method: 'GET' }, respondWith(p) { result = p; } });
    return (await result).text();
  }
  assert.match(await open('?lang=ja'), /navigator.standalone/);
  assert.match(await open('?__launch=installed'), /__assets=installed.*1$/);
  assert.equal(checks, 0);
  assert.match(await open('?__launch=browser'), /__assets=browser.*2$/);
  assert.equal(checks, 1);
  online = 3; broken = true;
  assert.match(await open('?__launch=browser'), /__assets=browser.*2$/);
  assert.equal(checks, 2);
  broken = false;
  assert.match(await open('?__launch=installed'), /__assets=installed.*1$/);
  assert.equal(checks, 2);
  assert.match(await open('?__launch=browser'), /__assets=browser.*3$/);
  assert.deepEqual(state, { manual: 1, browser: 3 });
});

test('one public GoatCounter visit, isolated from private URLs and offline use', () => {
  const entry = 'https://peterkuo.github.io/ph-retirement-ra7641/';
  const code = read('site.js').split('// Count public page visits only.')[1].split('// End page count.')[0];
  function simulate(url, online = true, frame = false) {
    const hits = [], handlers = new Set();
    const document = {
      visibilityState: 'hidden', title: 'private',
      addEventListener: (_, fn) => handlers.add(fn),
      removeEventListener: (_, fn) => handlers.delete(fn)
    };
    const self = {};
    runInNewContext(code.slice(code.indexOf('\n')), {
      location: new URL(url), navigator: { onLine: online }, window: { self, top: frame ? {} : self },
      document, fetch: (u, options) => { hits.push([new URL(u), options]); return Promise.reject(Error('blocked')); }
    });
    assert.equal(hits.length, 0);
    document.visibilityState = 'visible';
    for (let i = 0; i < 2; i++) for (const fn of handlers) fn();
    return hits;
  }
  for (const suffix of ['?lang=ja&room=private#private', 'index.html']) {
    const hits = simulate(entry + suffix);
    assert.equal(hits.length, 1);
    const [[u, options]] = hits;
    assert.equal(u.origin + u.pathname, 'https://taione.goatcounter.com/count');
    assert.deepEqual([...u.searchParams.keys()], ['p', 't', 'rnd']);
    assert.equal(u.searchParams.get('p'), '/ph-retirement-ra7641/');
    assert.equal(u.searchParams.get('t'), 'ph-retirement-ra7641');
    assert.equal(options.credentials, 'omit');
    assert.equal(options.referrerPolicy, 'origin');
  }
  for (const addr of ['file:///ph-retirement-ra7641/index.html', 'http://localhost/ph-retirement-ra7641/',
    'https://example.org/ph-retirement-ra7641/', entry + 'other.html', entry + 'offline.html', entry + 'nested/']) {
    assert.equal(simulate(addr).length, 0);
  }
  assert.equal(simulate(entry, false).length, 0);
  assert.equal(simulate(entry, true, true).length, 0);
});

test('history stays on demand, separate from offline files and automatic upgrades', () => {
  const page = read('index.html'), worker = read('sw.js');
  assert.match(page, /<dialog\b[^>]*aria-labelledby="guide"[\s\S]*?id="versions"[\s\S]*?<\/dialog>/);
  assert.match(page, /src="\.\/versions\.js"/);
  assert.ok(worker.includes("'./versions.js'"));
  assert.doesNotMatch(worker, /\.\/history\//);
  assert.doesNotMatch(read('offline.html'), /id="versions"|\.\/history\/|src="\.\/versions\.js"/);
  for (const t of Object.values(messages)) {
    for (const key of ['pastTitle', 'pastCurrent', 'pastHint', 'openPast', 'savePast', 'pastAll',
      'pastLoading', 'pastEmpty', 'pastUnavailable']) assert.ok(t[key]?.trim(), key);
  }
});

test('archive index is complete, newest first, with isolated, fixed, licensed copies', () => {
  const rows = JSON.parse(read('history/index.json'));
  const blocked = JSON.parse(read('tools/blocked-versions.json'));
  assert.ok(Array.isArray(rows) && Array.isArray(blocked));
  const files = ['index.json'];
  let previous = Infinity;
  for (const version of blocked) assert.match(version, /^v\d{3,}$/);
  for (const { version, date, commit } of rows) {
    assert.match(version, /^v\d{3,}$/);
    assert.ok(!blocked.includes(version), version + ' is blocked');
    assert.match(date, /^\d{4}-\d{2}-\d{2}$/);
    assert.match(commit, /^[0-9a-f]{40}$/);
    const number = Number(version.slice(1));
    assert.ok(number > 0 && number < previous);
    previous = number;
    const file = version + '.html';
    files.push(file);
    const html = read('history/' + file);
    assert.ok(html.includes("const RELEASE = '" + version + "';"));
    assert.match(html, /Content-Security-Policy.*default-src 'none'/);
    assert.match(html, /MIT License/);
    assert.doesNotMatch(html, /serviceWorker|goatcounter|sessionStorage|\bfetch\s*\(/i);
    for (const call of html.matchAll(/(?:localStorage\.\w+|indexedDB\.open)\((.*)/g)) {
      assert.ok(call[1].startsWith("'archive:ph-retirement-ra7641:" + version + ":' + "), file);
    }
  }
  assert.deepEqual(readdirSync('history').sort(), files.sort());
});

test('archive builder refuses networked, unlicensed or unsupported storage copies', () => {
  const html = read('offline.html'), license = read('LICENSE');
  const version = html.match(/const RELEASE = '(v\d+)';/)[1];
  assert.match(fixedHTML(html, version, license), /Content-Security-Policy/);
  assert.throws(() => fixedHTML(html.replace('</body>', '<script>fetch(url)</script></body>'), version, license));
  assert.throws(() => fixedHTML(html, version, ''));
  assert.throws(() => fixedHTML(html.replace('</body>', '<script>localStorage.clear()</script></body>'), version, license));
});

test('preview server allows every local asset referenced by index.html and sw.js', () => {
  const files = new Set();
  const self = { registration: { scope: 'https://example.org/project/' }, addEventListener() {} };
  runInNewContext(read('sw.js') + '\nfor (const f of files) seen.add(f);',
    { self, seen: files, importScripts() {}, RELEASE: 'test' });
  for (const [, url] of read('index.html').matchAll(/(?:href|src)="(\.\/[^"]+)"/g)) files.add(url);
  for (const f of files) {
    if (f === './') continue;
    const rel = f.replace(/^\.\//, '');
    assert.ok(isAllowedPreviewFile(rel), 'preview.mjs must allow ' + rel);
  }
});

test('qr.js helper must be called directly instead of QrEncode.encodeQR', () => {
  if (!existsSync('qr.js')) return;
  const targets = ['index.html', ...readdirSync('.').filter(f => f.endsWith('.js') && f !== 'qr.js')];
  for (const file of targets) {
    assert.doesNotMatch(read(file), /\bQrEncode\.encodeQR\b/, file + ' must call QrEncode(url, ...) directly');
  }
});

test('interactive controls with ids in index.html are wired in scripts', () => {
  const html = read('index.html');
  const scripts = readdirSync('.').filter(f => f.endsWith('.js') && f !== 'sw.js').map(read).join('\n');
  const dialogFormCloseIds = new Set(
    [...html.matchAll(/<form[^>]*method="dialog"[^>]*>[\s\S]*?<\/form>/gi)]
      .flatMap(m => [...m[0].matchAll(/<button\b[^>]*\bid="([^"]+)"/gi)].map(b => b[1]))
  );
  for (const [, tag, id] of html.matchAll(/<(button|select|input)\b[^>]*\bid="([^"]+)"/gi)) {
    if (dialogFormCloseIds.has(id)) continue;
    const escaped = id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const wired = new RegExp(`(['"\`#])${escaped}\\b`).test(scripts);
    assert.ok(wired, `Orphan <${tag} id="${id}"> in index.html is never referenced by any script`);
  }
});
