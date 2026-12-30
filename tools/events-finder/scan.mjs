// Scans every page in sources.json: scrolls it, reads its text, its PDF calendar and its posters.
// Uses no AI service and no paid service. Writes out/result.json.
//   node scan.mjs                 all sources
//   node scan.mjs --only EFORT    one source
//   node scan.mjs --chat <folder> an unzipped WhatsApp "Export chat" folder (stays on this machine)
import { chromium } from 'playwright';
import { createWorker, PSM } from 'tesseract.js';
import sharp from 'sharp';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { findDates, toEvent, dedupe, parseChat, titleFrom, cityOf } from './lib.mjs';

const args = process.argv.slice(2), arg = k => { const i = args.indexOf(k); return i < 0 ? '' : args[i + 1]; };
const today = arg('--today') || new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' });
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36 OrthoEventsFinder/1.0';
const MAX_POSTERS = 25;
const sleep = ms => new Promise(r => setTimeout(r, ms));

let worker;
async function ocr(buf) {
  if (!worker) {
    const eng = path.dirname(createRequire(import.meta.url).resolve('@tesseract.js-data/eng/package.json'));
    worker = await createWorker('eng', 1, { langPath: path.join(eng, '4.0.0'), cacheMethod: 'none' });
  }
  const img = await sharp(buf, { limitInputPixels: 6e7 }).flatten({ background: '#fff' }).resize({ width: 2000 }).grayscale().normalise().png().toBuffer();
  let text = '';
  // Normal page reading first; if no date comes out, look for scattered text, as posters often have.
  for (const mode of [PSM.AUTO, PSM.SPARSE_TEXT]) {
    await worker.setParameters({ tessedit_pageseg_mode: mode });
    text += '\n' + (await worker.recognize(img)).data.text;
    if (findDates(text, today).length) break;
  }
  return text;
}

const robots = new Map();
async function allowed(ctx, url) {
  const u = new URL(url);
  if (!robots.has(u.origin)) {
    let rules = [];
    try {
      const r = await ctx.request.get(u.origin + '/robots.txt', { timeout: 15000 });
      if (r.ok()) {
        let mine = false, inAgents = false;
        for (const raw of (await r.text()).split('\n')) {
          const [k, ...v] = raw.replace(/#.*/, '').split(':'), val = v.join(':').trim(), key = k.trim().toLowerCase();
          if (key === 'user-agent') { mine = (inAgents && mine) || val === '*'; inAgents = true; }
          else if (key) { inAgents = false; if (mine && (key === 'disallow' || key === 'allow') && val) rules.push([key === 'allow', val]); }
        }
      }
    } catch { /* no robots file: allowed */ }
    robots.set(u.origin, rules);
  }
  const p = u.pathname + u.search;
  const hit = robots.get(u.origin).filter(([, v]) => new RegExp('^' + v.replace(/[.+?^{}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\$$/, '$')).test(p)).sort((a, b) => b[1].length - a[1].length)[0];
  return !hit || hit[0];
}

async function scroll(page, times) {
  let last = 0, still = 0;
  for (let i = 0; i < times && still < 2; i++) {
    const h = await page.evaluate(() => { window.scrollTo(0, document.body.scrollHeight); return document.body.scrollHeight; });
    await sleep(900);
    still = h === last ? still + 1 : 0;
    last = h;
  }
}

/** Runs in the page: small text blocks that hold a date, calendar data for search engines, posters, links. */
function collect() {
  const DATE = /\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b|\b\d{1,2}[/.]\d{1,2}[/.]20\d\d\b|\b20\d\d-\d\d-\d\d\b|يناير|فبراير|مارس|[أا]بريل|مايو|يوني|يولي|[أا]غسطس|سبتمبر|[أا]كتوبر|نوفمبر|ديسمبر/gi;
  const count = el => (el.innerText?.match(DATE) || []).length;
  const seen = new Set(), blocks = [];
  for (const el of document.querySelectorAll('body *')) {
    if (/^(SCRIPT|STYLE|NOSCRIPT|OPTION|SELECT)$/.test(el.tagName)) continue;
    const n = count(el);
    if (!n || [...el.children].some(c => count(c))) continue;
    let box = el;
    while (box.parentElement && box.parentElement !== document.body && count(box.parentElement) === n && box.parentElement.innerText.length < 900) box = box.parentElement;
    // A block that is only the date: its title sits in the block around it.
    while (box.parentElement && box.parentElement !== document.body && box.innerText.trim().length < 30 && box.parentElement.innerText.length < 900) box = box.parentElement;
    if (seen.has(box)) continue;
    seen.add(box);
    const links = [...box.querySelectorAll('a[href]')].concat(box.closest('a[href]') || []);
    const link = links.filter(a => /^https?:/.test(a.href)).sort((a, b) => b.innerText.trim().length - a.innerText.trim().length)[0];
    const head = box.querySelector('h1,h2,h3,h4,h5,[class*=title]');
    blocks.push({ text: box.innerText.slice(0, 1500), title: (head?.innerText || '').trim() || (link?.innerText || '').trim(), url: link?.href || location.href });
  }
  const ld = [];
  for (const s of document.querySelectorAll('script[type="application/ld+json"]')) {
    try {
      const walk = o => { if (Array.isArray(o)) o.forEach(walk); else if (o && typeof o === 'object') { if (/Event$/.test([].concat(o['@type'] || '')[0]) && o.startDate) ld.push(o); Object.values(o).forEach(walk); } };
      walk(JSON.parse(s.textContent));
    } catch { /* broken data on the page */ }
  }
  const posters = [...document.images].filter(i => i.naturalWidth >= 350 && i.naturalHeight >= 250 && i.naturalWidth / i.naturalHeight < 2.6 && i.naturalHeight / i.naturalWidth < 2.6)
    .map(i => ({ src: i.currentSrc || i.src, url: i.closest('a[href^=http]')?.href || '' }));
  for (const el of document.querySelectorAll('[style*="background-image"]')) {
    const m = el.style.backgroundImage.match(/url\(["']?(https?:[^"')]+)/);
    if (m && el.clientWidth >= 250 && el.clientHeight >= 180) posters.push({ src: m[1], url: el.closest('a[href^=http]')?.href || (el.tagName === 'A' ? el.href : '') });
  }
  return { blocks, ld, posters, links: [...document.querySelectorAll('a[href]')].map(a => ({ href: a.href, text: a.innerText.trim() })), title: document.title };
}

const ldText = o => { const l = [].concat(o.location || [])[0] || {}; return [o.name, String(o.startDate).slice(0, 10) + (o.endDate ? ' ' : ''), typeof l === 'string' ? l : [l['@type'] === 'VirtualLocation' ? 'online' : '', l.name, JSON.stringify(l.address || '')].join(' '), /Online/.test(o.eventAttendanceMode) ? 'online' : ''].join('\n'); };

function pdfEvents(buf, src, url) {
  mkdirSync('out', { recursive: true });
  writeFileSync('out/calendar.pdf', buf);
  const text = execFileSync('pdftotext', ['-layout', 'out/calendar.pdf', '-'], { maxBuffer: 2e7 }).toString();
  if (args.includes('--debug')) console.log(text.slice(0, 7000));
  const counts = {};
  for (const m of text.matchAll(/(?<!\d)20[2-4]\d(?!\d)/g)) counts[m[0]] = (counts[m[0]] || 0) + 1;
  const year = +(Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] || 0);
  const items = [];
  for (const line of text.split('\n')) {
    if (findDates(line, today, year).length) items.push(line);
    else if (items.length && line.trim()) items[items.length - 1] += '\n' + line;
  }
  return items.map(t => {
    const first = t.split('\n')[0];
    const cells = first.trim().split(/\s{2,}/).filter(c => !findDates(c, today, year).length);
    const title = cells.sort((a, b) => b.length - a.length)[0] || '';
    return cityOf(first) ? toEvent({ text: first, title, url, from: 'list' }, { ...src, year }, today) : null;
  }).filter(Boolean);
}

async function scanSource(ctx, src) {
  const events = [], stats = { name: src.name, pages: 0, posters: 0, unread: 0, errors: [] };
  const queue = src.pages.map(u => ({ url: u, main: true })), done = new Set(), posterSeen = new Set();
  let followed = 0;
  while (queue.length) {
    const { url, main } = queue.shift();
    if (done.has(url)) continue;
    done.add(url);
    if (!await allowed(ctx, url)) { stats.errors.push('the site asks robots not to read ' + url); continue; }
    const page = await ctx.newPage();
    try {
      const res = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 });
      if (!res || res.status() >= 400) throw new Error('HTTP ' + (res ? res.status() : 'none'));
      await page.waitForLoadState('networkidle', { timeout: 12000 }).catch(() => {});
      await scroll(page, src.scroll || 10);
      const c = await page.evaluate(collect);
      if (/just a moment|attention required|access denied/i.test(c.title)) throw new Error('the site blocked the visit');
      stats.pages++;
      if (args.includes('--debug')) console.log(url, 'blocks', c.blocks.length, 'posters', c.posters.length, 'ld', c.ld.length, JSON.stringify(c.blocks.slice(0, 6)));
      const add = e => e && events.push(e);
      for (const o of c.ld) {
        const e = toEvent({ text: ldText(o), title: o.name, url: o.url || url }, src, today);
        if (e && o.endDate && String(o.endDate).slice(0, 10) >= e.start) e.end = String(o.endDate).slice(0, 10);
        add(e);
      }
      for (const b of c.blocks) add(toEvent({ ...b, title: b.title || (main ? '' : c.title) }, src, today));
      if (src.pdf) {
        const a = c.links.find(l => l.text.includes(src.pdf) && /asset|\.pdf/i.test(l.href)) || c.links.find(l => l.text.includes(src.pdf));
        if (!a) throw new Error('calendar link not found');
        const r = await ctx.request.get(a.href, { timeout: 60000 });
        if (!r.ok()) throw new Error('calendar HTTP ' + r.status());
        pdfEvents(await r.body(), src, a.href).forEach(add);
      }
      if (src.posters) for (const p of c.posters) {
        if (stats.posters >= MAX_POSTERS) break;
        if (posterSeen.has(p.src) || /logo|icon|avatar|gallery|doctors|testimonial/i.test(p.src)) continue;
        posterSeen.add(p.src);
        try {
          const r = await ctx.request.get(p.src, { timeout: 30000 });
          const text = await ocr(await r.body());
          stats.posters++;
          if (args.includes('--debug')) console.log('POSTER', p.src, JSON.stringify(text.slice(0, 700)));
          add(toEvent({ text, title: titleFrom(text, today), url: p.url || url, image: p.src, from: 'poster' }, src, today));
        } catch { stats.unread++; }
      }
      if (src.follow && main) for (const l of c.links) if (new RegExp(src.follow).test(l.href) && !done.has(l.href) && followed < (src.maxFollow || 5) && !queue.some(q => q.url === l.href)) { followed++; queue.push({ url: l.href, main: false }); }
      if (src.next) for (const l of c.links) if (new RegExp(src.next).test(l.href) && new URL(l.href).pathname === new URL(src.pages[0]).pathname && !done.has(l.href) && !queue.some(q => q.url === l.href) && done.size + queue.length < (src.maxPages || 5)) queue.push({ url: l.href, main: true });
    } catch (e) {
      stats.errors.push(url + ': ' + String(e.message).split('\n')[0].slice(0, 160));
    } finally { await page.close(); }
    await sleep(1500);
  }
  return { events, stats };
}

async function scanChat(dir) {
  const src = { name: 'WhatsApp group', posters: true }, events = [], stats = { name: src.name, pages: 1, posters: 0, unread: 0, errors: [] };
  const txt = readdirSync(dir).find(f => f.endsWith('.txt'));
  if (!txt) throw new Error('no chat .txt file in ' + dir);
  for (const m of parseChat(readFileSync(path.join(dir, txt), 'utf8'))) {
    const url = (m.text.match(/https?:\/\/[^\s<>"]+/) || [''])[0];
    let text = m.text, from = 'text';
    const file = m.file && path.join(dir, path.basename(m.file));
    if (file && existsSync(file)) {
      try { const read = await ocr(readFileSync(file)); stats.posters++; if (!findDates(text, today).length) from = 'poster'; text += '\n' + read; } catch { stats.unread++; }
    }
    const e = toEvent({ text, title: titleFrom(text, today), url, from }, src, today);
    if (e) { e.org = 'UNVERIFIED'; events.push(e); }
  }
  return { events, stats };
}

const results = [];
if (arg('--chat')) results.push(await scanChat(arg('--chat')));
else {
  const sources = JSON.parse(readFileSync(new URL('./sources.json', import.meta.url))).filter(s => !arg('--only') || s.name === arg('--only'));
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ userAgent: UA, locale: 'en-GB', timezoneId: 'Africa/Cairo', viewport: { width: 1280, height: 1600 } });
  for (const s of sources) results.push(await scanSource(ctx, s));
  await browser.close();
}
if (worker) await worker.terminate();
const events = dedupe(results.flatMap(r => r.events)), stats = results.map(r => ({ ...r.stats, found: r.events.length }));
mkdirSync('out', { recursive: true });
writeFileSync('out/result.json', JSON.stringify({ today, events, stats }, null, 1));
console.log(JSON.stringify({ stats, events }, null, 1));
if (stats.every(s => !s.pages)) { console.error('No source could be read.'); process.exit(1); }
