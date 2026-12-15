#!/usr/bin/env node
// Who is working on what right now? Pure git, no token, works on any machine.
//
//   node tools/status.mjs                 list every active branch and the files it changes
//   node tools/status.mjs js/data.js ...  also warn if anyone else is changing these files
//
// Run it before you start a task and again before you push. A branch counts as
// "active" if it is not merged into origin/main yet. Branches with no commit for
// STALE_DAYS are shown as stale: probably abandoned, but ask before taking over.
import { execFileSync } from 'node:child_process';

const STALE_DAYS = 3;
const git = (...a) => execFileSync('git', a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const lines = (s) => (s ? s.split('\n').filter(Boolean) : []);

try {
  git('fetch', '--prune', '--quiet', 'origin');
} catch (e) {
  console.log(`WARN  could not fetch from origin, showing what this machine last saw (${e.message.split('\n')[0]})`);
}

const current = (() => { try { return git('symbolic-ref', '--short', 'HEAD'); } catch { return ''; } })();
const base = 'origin/main';

// Files I care about: the ones given on the command line, plus what my branch already changes.
const mine = new Set(process.argv.slice(2));
if (current && current !== 'main') {
  for (const f of lines(git('diff', '--name-only', `${base}...HEAD`))) mine.add(f);
  for (const f of lines(git('diff', '--name-only', 'HEAD'))) mine.add(f);
}

const branches = lines(git('for-each-ref', '--format=%(refname:short)', 'refs/remotes/origin'))
  .filter((b) => b !== 'origin/HEAD' && b !== 'origin' && b !== base)
  .filter((b) => b !== `origin/${current}`);

const now = Date.now();
const rows = [];
for (const b of branches) {
  if (lines(git('rev-list', '--count', `${base}..${b}`))[0] === '0') continue; // nothing unmerged
  const [when, who, subject] = git('log', '-1', '--format=%ct%x09%an%x09%s', b).split('\t');
  const files = lines(git('diff', '--name-only', `${base}...${b}`));
  const ageH = (now / 1000 - Number(when)) / 3600;
  rows.push({ b: b.replace(/^origin\//, ''), who, subject, ageH, files, overlap: files.filter((f) => mine.has(f)) });
}
rows.sort((a, b) => a.ageH - b.ageH);

const age = (h) => (h < 1 ? `${Math.round(h * 60)} min ago` : h < 48 ? `${Math.round(h)} h ago` : `${Math.round(h / 24)} days ago`);
const mainLast = git('log', '-1', '--format=%cr: %s (%an)', base);
console.log(`main last changed ${mainLast}`);
if (current) {
  const behind = git('rev-list', '--count', `HEAD..${base}`);
  if (behind !== '0') console.log(`WARN  your branch "${current}" is ${behind} commit(s) behind main. Merge or rebase main now.`);
}
console.log(`\n${rows.length} other active branch(es):`);
for (const r of rows) {
  const stale = r.ageH > STALE_DAYS * 24 ? '  [STALE]' : '';
  console.log(`\n- ${r.b}  (${r.who}, ${age(r.ageH)})${stale}\n  last commit: ${r.subject}`);
  for (const f of r.files) console.log(`    ${r.overlap.includes(f) ? '!!' : '  '} ${f}`);
}

const clashes = rows.filter((r) => r.overlap.length && r.ageH <= STALE_DAYS * 24);
if (clashes.length) {
  console.log('\nOVERLAP: someone else is changing the same files (marked !! above).');
  console.log('Pick another task, or keep your edits to separate parts of the file (append new entries at the end),');
  console.log('look at their draft pull request, and merge main often. If it is the same feature, stop and ask a human.');
  process.exitCode = 2;
} else if (mine.size) {
  console.log('\nNo overlap with your files. Go ahead.');
}
