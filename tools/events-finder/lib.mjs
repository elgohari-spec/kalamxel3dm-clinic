// Pure text logic: dates, places, relevance, titles, duplicates. No network, no browser.
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const AR_MONTHS = { يناير: 1, فبراير: 2, مارس: 3, أبريل: 4, ابريل: 4, مايو: 5, يونيو: 6, يونيه: 6, يوليو: 7, يوليه: 7, أغسطس: 8, اغسطس: 8, سبتمبر: 9, أكتوبر: 10, اكتوبر: 10, نوفمبر: 11, ديسمبر: 12 };
const M = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?|' + Object.keys(AR_MONTHS).join('|') + ')(?![a-z\\u0600-\\u06ff])\\.?';
const D = '(?<!\\d)(\\d{1,2})(?!\\d)(?:\\s?(?:st|nd|rd|th))?(?![a-z]*:\\d)';
const Y = '(?:\\s*[,\\-/|]?\\s*(20\\d{2})(?!\\d))?';
const SEP = '\\s*(?:-|to|till|until|and|&|:|الى|إلى)\\s*';
const LIST = '(?:\\s*[,&]\\s*\\d{1,2}(?:st|nd|rd|th)?)*';
const WD = '(?:(?:sat|sun|mon|tue|wed|thu|fri)[a-z]*\\.?,?\\s*)?';
const rx = s => new RegExp(s, 'gi');
const PATTERNS = [
  [rx('(?<!\\d)(20\\d{2})-(\\d{2})-(\\d{2})(?!\\d)'), m => [+m[1], +m[2], +m[3], +m[2], +m[3]]],
  [rx('(?<!\\d)(\\d{1,2})[/.](\\d{1,2})[/.](20\\d{2})(?!\\d)'), m => [+m[3], +m[2], +m[1], +m[2], +m[1]]],
  [rx(D + '\\s*(?:of\\s+)?' + M + Y + SEP + WD + D + '\\s*(?:of\\s+)?' + M + Y), m => [+(m[6] || m[3]) || 0, mon(m[2]), +m[1], mon(m[5]), +m[4]]],
  [rx(M + '\\s*' + D + Y + SEP + WD + M + '\\s*' + D + Y), m => [+(m[6] || m[3]) || 0, mon(m[1]), +m[2], mon(m[4]), +m[5]]],
  [rx(D + LIST + SEP + WD + D + '\\s*(?:of\\s+)?' + M + Y), m => [+m[4] || 0, mon(m[3]), +m[1], mon(m[3]), +m[2]]],
  [rx(M + '\\s*' + D + LIST + SEP + D + Y), m => [+m[4] || 0, mon(m[1]), +m[2], mon(m[1]), +m[3]]],
  [rx(D + '\\s*(?:of\\s+)?' + M + Y), m => [+m[3] || 0, mon(m[2]), +m[1], mon(m[2]), +m[1]]],
  [rx(M + '\\s*' + D + Y), m => [+m[3] || 0, mon(m[1]), +m[2], mon(m[1]), +m[2]]]
];
function mon(s) { s = s.toLowerCase().replace('.', ''); return AR_MONTHS[s] || MONTHS.indexOf(s.slice(0, 3)) + 1; }
const iso = (y, m, d) => [y, String(m).padStart(2, '0'), String(d).padStart(2, '0')].join('-');
const valid = (y, m, d) => m >= 1 && m <= 12 && d >= 1 && new Date(Date.UTC(y, m - 1, d)).getUTCMonth() === m - 1;

export const normalize = s => String(s || '')
  .replace(/[٠-٩]/g, c => c.charCodeAt(0) - 0x660)
  .replace(/[\u2010-\u2015\u2212~]/g, '-').replace(/[\u200e\u200f\u00ad]/g, '').replace(/\u00a0/g, ' ')
  .replace(/(\d)\s?["'“”‘’°*]+/g, '$1');

/** Every date or date range in the text. yearKnown=false means the source did not print a year. */
export function findDates(text, today, defaultYear = 0) {
  let t = normalize(text).replace(/[ \t]*\n[ \t]*/g, ' ');
  const years = [...new Set([...t.matchAll(/(?<!\d)20[2-4]\d(?!\d)/g)].map(m => +m[0]))];
  const out = [];
  for (const [re, pick] of PATTERNS) {
    t = t.replace(re, (...a) => {
      const str = a[0], index = a.find(x => typeof x === 'number');
      let [y, m1, d1, m2, d2] = pick(a);
      let known = true;
      if (!y) y = defaultYear || (years.length === 1 ? years[0] : 0);
      if (!y) { known = false; y = +today.slice(0, 4); if (iso(y, m2, d2) < today) y++; }
      const endY = m2 < m1 ? y + 1 : y;
      // "30 Dec - 2 Jan 2027": the printed year belongs to the end date.
      const sy = m2 < m1 && known ? y - 1 : y, ey = m2 < m1 && known ? y : endY;
      if (!valid(sy, m1, d1) || !valid(ey, m2, d2)) return str;
      const start = iso(sy, m1, d1), end = iso(ey, m2, d2);
      const days = (Date.parse(end) - Date.parse(start)) / 864e5;
      if (days < 0 || days > 21) return str;
      out.push({ start, end, index, yearKnown: known });
      return '\u0001'.repeat(str.length);
    });
  }
  return out.sort((a, b) => a.index - b.index);
}

const CITIES = [
  ['القاهرة', /\bcairo\b|القاهرة|القاهره/i], ['الإسكندرية', /\balexandria\b|الإسكندرية|الاسكندرية/i], ['الجيزة', /\bgiza\b|الجيزة/i],
  ['الإسماعيلية', /\bismail[iy]+a\b|الإسماعيلية|الاسماعيلية/i], ['بورسعيد', /\bport[\s-]?said\b|بورسعيد/i], ['العين السخنة', /\bain (?:el[\s-]?)?sok?hna\b|العين السخنة/i],
  ['السويس', /\bsuez\b(?! canal)|السويس/i], ['المنصورة', /\bmansoura\b|المنصورة/i], ['طنطا', /\btanta\b|طنطا/i], ['الزقازيق', /\bzagazig\b|الزقازيق/i],
  ['أسيوط', /\bass?[iy]o?ut\b|أسيوط|اسيوط/i], ['سوهاج', /\bsohag\b|سوهاج/i], ['الأقصر', /\bluxor\b|الأقصر|الاقصر/i], ['أسوان', /\baswan\b|أسوان|اسوان/i],
  ['الغردقة', /\bhurghada\b|الغردقة/i], ['شرم الشيخ', /\bsharm\b|شرم الشيخ/i], ['الجونة', /\b(?:el[\s-]?)?gouna\b|الجونة/i], ['رأس البر', /\bras el[\s-]?bar\b|رأس البر/i],
  ['المنيا', /\bmin[iy]a\b|المنيا/i], ['بنها', /\bbenha\b|بنها/i], ['بني سويف', /\bbeni[\s-]?suef\b|بني سويف/i], ['الفيوم', /\bfayoum\b|الفيوم/i], ['دمياط', /\bdamietta\b|دمياط/i],
  ['مصر', /\begypt\b|(?<![\u0600-\u06ff])مصر(?![\u0600-\u06ff])/i]
];
export const cityOf = t => (CITIES.find(([, re]) => re.test(t)) || [''])[0];
export const isOnline = t => /\bwebinar|\bonline\b|\bvirtual\b|\blive ?stream|\bzoom\b|\bhybrid\b|أونلاين|اونلاين|ويبينار/i.test(t);
export const isOrtho = t => /ortho|trauma\b|fractur|arthro(?!pod)|\bspin(?:e|al)\b|\bknee\b|\bhip\b|shoulder|\belbow\b|\bwrist\b|hand surgery|foot (?:and|&) ankle|sports? (?:medicine|injur)|musculoskeletal|osteo(?:tomy|synthesis|porosis)|scoliosis|deformit|\bilizarov\b|\bAO ?(?:trauma|spine|recon)|عظام|مفاصل|كسور|مناظير/i.test(t);
const EVENT_WORD = /congress|conference|course|workshop|webinar|symposium|seminar|meeting|master ?class|summit|training|cadaver|\bday\b|\bforum\b|fellowship|مؤتمر|ورشة|كورس|ندوة|دورة/i;
export const isEventLike = t => EVENT_WORD.test(t);
export const typeOf = (t, online) => online ? 'web' : /course|workshop|master ?class|training|cadaver|principles|ورشة|كورس|دورة/i.test(t) ? 'course' : 'conf';

/** 24h/12h time, only when the source itself says it is Cairo/Egypt time. Otherwise empty. */
export function cairoTime(t) {
  const m = normalize(t).match(/(\d{1,2})(?:[:.](\d{2}))?\s*([ap])\.?m\.?[^\n]{0,40}?\b(?:cairo|egypt|clt)\b/i);
  return m ? m[1] + ':' + (m[2] || '00') + (m[3].toLowerCase() === 'a' ? ' صباحًا' : ' مساءً') : '';
}

export const clean = s => normalize(s).replace(/\+?\d[\d\s-]{8,}\d/g, '').replace(/\S+@\S+/g, '').replace(/\s+/g, ' ').replace(/^[\s\-|•·,:;.]+|[\s\-|•·,:;]+$/g, '').trim();

/** Best title out of free text (poster or chat message): the event line plus the lines it wraps over. */
export function titleFrom(text, today) {
  const lines = String(text).split(/\n/).map(clean).filter(l => (l.match(/[a-z\u0600-\u06ff]/gi) || []).length >= 4 && (l.match(/[a-z\u0600-\u06ff\d\s]/gi) || []).length / l.length > 0.75);
  const plain = l => !findDates(l, today).length && !/https?:|www\.|register|scan|whats?app|^venue|^date|^time|hotel/i.test(l);
  let i = lines.findIndex(l => EVENT_WORD.test(l) && isOrtho(l) && plain(l));
  if (i < 0) i = lines.findIndex(l => EVENT_WORD.test(l) && plain(l));
  if (i < 0) return clean(lines.find(l => isOrtho(l) && plain(l)) || '').slice(0, 140);
  let t = lines[i];
  const next = lines[i + 1];
  if (next && t.length < 70 && plain(next)) t += ' ' + next;
  if (!isOrtho(t) && lines[i - 1] && plain(lines[i - 1])) t = lines[i - 1] + ' ' + t;
  return t.slice(0, 140);
}

const STOP = new Set('the of and for in on to a an with annual international event efort webinar course conference congress egypt cairo'.split(' '));
const tokens = s => new Set(normalize(s).toLowerCase().replace(/[^a-z0-9\u0600-\u06ff]+/g, ' ').split(' ').filter(w => w.length > 1 && !STOP.has(w)));
/** Same start date and mostly the same title words = the same event seen twice. */
export function sameEvent(a, b) {
  if (a.start !== b.start) return false;
  const x = tokens(a.title), y = tokens(b.title);
  if (!x.size || !y.size) return normalize(a.title).toLowerCase() === normalize(b.title).toLowerCase();
  const both = [...x].filter(w => y.has(w)).length;
  // ORP (theatre staff) courses run beside the surgeons' course under the same name.
  if (x.has('orp') !== y.has('orp')) return false;
  return both / Math.min(x.size, y.size) >= 0.6;
}
export function dedupe(list) {
  const out = [];
  // Prefer typed text over poster reading when both exist.
  for (const e of [...list].sort((a, b) => (a.from === 'poster') - (b.from === 'poster'))) {
    const same = out.find(o => sameEvent(o, e));
    if (!same) out.push({ ...e });
    else for (const k of ['city', 'time', 'fee', 'image']) if (!same[k] && e[k]) same[k] = e[k];
  }
  return out.sort((a, b) => a.start < b.start ? -1 : a.start > b.start ? 1 : 0);
}

/** Turn one block of text into an event, or null when it is not one we want. */
export function toEvent({ text, title, url, image, from }, src, today) {
  const max = iso(+today.slice(0, 4) + 2, 12, 31);
  const dates = findDates(text, today, src.year || 0).filter(d => d.end >= today && d.start <= max);
  if (!dates.length) return null;
  const all = title + '\n' + text;
  const city = cityOf(all), online = isOnline(all);
  if (!city && !online && !src.assumeEgypt) return null;
  if (!src.ortho && !isOrtho(all)) return null;
  const t = clean(title && clean(title).length > 7 ? title : titleFrom(text, today)).slice(0, 160);
  if (!t || (from !== 'list' && !isEventLike(all)) || /\btest (?:course|event)\b/i.test(t)) return null;
  const known = dates.find(d => d.yearKnown) || dates[0];
  const notes = [];
  if (!known.yearKnown) notes.push('year not printed');
  if (from === 'poster') notes.push('read from a poster image, check the date');
  if (dates.length > 1 && from !== 'list') notes.push('several dates on the page, check which is the event');
  if (!city && !online) notes.push('place not found');
  const webOnly = online && !city;
  return { start: known.start, end: known.end, title: t, org: src.name, type: typeOf(t, webOnly), city: webOnly ? '' : city, time: webOnly ? cairoTime(text) : '', fee: /\bfree (?:registration|webinar|attendance|of charge|to attend)|registration is free|مجان/i.test(all) ? 'مجاني' : '', url, image: image || '', from: from || 'text', notes };
}

/** Row in the exact format of the EVENTS array on the events page. */
export const toRow = e => [e.start, e.end, e.title, e.org, e.type, e.city, e.time, e.fee, e.url, /webinargeek|register|registration/i.test(e.url) ? 1 : 0];

/** WhatsApp "Export chat" text. Senders' names and numbers are dropped here and never leave this function. */
export function parseChat(txt) {
  const head = /^\u200e?\[?(\d{1,2}[/.]\d{1,2}[/.]\d{2,4}),?\s+\d{1,2}:\d{2}(?::\d{2})?(?:\s*[ap]\.?m\.?|\s*[صم])?\]?\s*(?:-\s*)?(.*)$/i;
  const out = [];
  for (const line of txt.replace(/\u202f/g, ' ').split(/\r?\n/)) {
    const m = line.match(head);
    if (m) {
      const c = m[2].indexOf(': ');
      if (c < 0) { out.push(null); continue; } // system line: joined, left, changed number
      out.push({ text: m[2].slice(c + 2), file: '' });
    } else if (out.length && out.at(-1)) out.at(-1).text += '\n' + line;
  }
  return out.filter(Boolean).map(x => {
    const f = x.text.match(/([\w\-. ]+\.(?:jpe?g|png|webp))\s*\(file attached\)|<attached:\s*([^>]+\.(?:jpe?g|png|webp))>/i);
    return { text: x.text.replace(/\u200e?<attached:[^>]*>|[^\n]*\(file attached\)|<Media omitted>/gi, '').trim(), file: f ? (f[1] || f[2]).trim() : '' };
  });
}
