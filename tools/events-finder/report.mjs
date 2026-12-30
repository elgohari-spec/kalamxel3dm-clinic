// Turns out/result.json into one report. In GitHub Actions it opens it as an issue, which GitHub emails to the owner.
// Events already listed in an earlier report, or already on the website, are left out.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { sameEvent, toRow } from './lib.mjs';

const MARK = 'events-finder-state:';
const { GITHUB_TOKEN, GITHUB_REPOSITORY, GITHUB_REPOSITORY_OWNER, DRY_RUN } = process.env;
const api = async (p, o = {}) => {
  const r = await fetch('https://api.github.com' + p, { ...o, headers: { authorization: 'Bearer ' + GITHUB_TOKEN, accept: 'application/vnd.github+json', 'content-type': 'application/json' } });
  if (!r.ok) throw new Error('GitHub ' + r.status + ' ' + p + ' ' + (await r.text()).slice(0, 200));
  return r.json();
};
export const readState = body => { const m = String(body || '').match(new RegExp('<!-- ' + MARK + '(.*?) -->', 's')); return m ? JSON.parse(m[1].replace(/\\u002d/g, '-')) : { seen: [], broken: [] }; };
const writeState = s => '<!-- ' + MARK + JSON.stringify(s).replace(/-/g, '\\u002d') + ' -->';
const esc = s => String(s).replace(/[\\`*_[\]<>|@#]/g, c => '\\' + c).replace(/\\@/g, '@\u200b');
const D = s => new Date(s + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

export function build({ today, events, stats }, seen, brokenBefore) {
  const fresh = events.filter(e => !seen.some(s => sameEvent(s, e)));
  const broken = stats.filter(s => s.errors.length && !s.pages);
  const newlyBroken = broken.filter(s => !brokenBefore.includes(s.name));
  const posters = stats.reduce((n, s) => n + s.posters, 0);
  const L = ['[Hub → Agent 2 · Mode C · Status: Draft – needs approval]', ''];
  L.push(fresh.length ? `**${fresh.length} new event${fresh.length > 1 ? 's' : ''}.** Tick the ones you want on the website. Nothing is published from here.` : '**No new events**, but a website stopped working for the finder.', '');
  for (const e of fresh) {
    const when = e.start === e.end ? D(e.start) : D(e.start) + ' to ' + D(e.end);
    L.push(`- [ ] **${esc(e.title)}**`, `  ${when} · ${e.city || 'Online'}${e.time ? ' · ' + e.time + ' (Cairo)' : ''} · ${esc(e.org)}${e.fee ? ' · Free' : ' · Fee: UNVERIFIED'}${e.url ? ` · [Open the page](${e.url})` : ''}`);
    if (e.notes.length) L.push(`  ⚠ ${e.notes.join('; ')}`);
    if (e.image) L.push(`  [See the poster](${e.image})`);
  }
  L.push('', '---', `Checked ${D(today)}: ` + stats.map(s => `${s.name} (${s.pages ? s.found + ' found' : 'could not be read'})`).join(', ') + `. Posters read: ${posters}.`);
  for (const s of stats.filter(s => s.errors.length)) L.push('', `⚠ ${esc(s.name)}: ${esc(s.errors.slice(0, 2).join('; '))}`);
  if (fresh.length) L.push('', '<details><summary>Rows for the website</summary>', '', '```js', ...fresh.map(e => JSON.stringify(toRow(e)) + ','), '```', '</details>');
  const state = { seen: fresh.map(e => ({ start: e.start, title: e.title })), broken: broken.map(s => s.name) };
  return { send: fresh.length > 0 || newlyBroken.length > 0, title: fresh.length ? `Ortho events: ${fresh.length} new (${D(today)})` : `Ortho events: a website could not be read (${D(today)})`, body: L.join('\n').slice(0, 55000) + '\n\n' + writeState(state) };
}

if (process.argv[1]?.endsWith('report.mjs')) {
  const result = JSON.parse(readFileSync('out/result.json'));
  const seen = []; let brokenBefore = [];
  const live = new URL('../../site/events.html', import.meta.url);
  if (existsSync(live)) for (const m of readFileSync(live, 'utf8').matchAll(/^\['(\d{4}-\d\d-\d\d)','[\d-]+','((?:[^'\\]|\\.)*)'/gm)) seen.push({ start: m[1], title: m[2] });
  if (GITHUB_TOKEN) {
    for (let page = 1; ; page++) {
      const issues = await api(`/repos/${GITHUB_REPOSITORY}/issues?labels=ortho-events&state=all&per_page=100&page=${page}`);
      // Trust only reports this workflow wrote.
      issues.filter(i => i.user.login === 'github-actions[bot]').forEach((i, n) => { const s = readState(i.body); seen.push(...s.seen); if (page === 1 && n === 0) brokenBefore = s.broken; });
      if (issues.length < 100) break;
    }
  }
  const r = build(result, seen, brokenBefore);
  writeFileSync('out/report.md', r.body);
  console.log(r.title + '\n' + r.body);
  if (!r.send) console.log('Nothing new: no report sent.');
  else if (GITHUB_TOKEN && !DRY_RUN) {
    const i = await api(`/repos/${GITHUB_REPOSITORY}/issues`, { method: 'POST', body: JSON.stringify({ title: r.title, body: r.body, labels: ['ortho-events'], assignees: [GITHUB_REPOSITORY_OWNER] }) });
    console.log('Report: ' + i.html_url);
  }
}
