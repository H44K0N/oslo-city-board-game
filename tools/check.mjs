#!/usr/bin/env node
// Repo check. No dependencies: needs only Node 18+.
// Run from the repo root:  node tools/check.mjs
// CI runs the same command. Fix every ERROR before opening a pull request.
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import vm from 'node:vm';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const errors = [];
const warnings = [];
const err = (m) => errors.push(m);
const warn = (m) => warnings.push(m);

// 1. Every JS file parses (vendored libraries skipped).
// Vendored or generated files: never edited by hand, not checked.
const VENDORED = new Set(['peerjs.min.js', 'mespeak.bundle.js']);
const jsFiles = readdirSync(path.join(root, 'js')).filter((f) => f.endsWith('.js') && !VENDORED.has(f));
for (const f of jsFiles) {
  try {
    execFileSync(process.execPath, ['--check', path.join(root, 'js', f)], { stdio: 'pipe' });
  } catch (e) {
    err(`js/${f} has a syntax error:\n${e.stderr}`);
  }
}

// 2. Every local script and stylesheet in index.html exists (cache-busting ?v= ignored),
//    and every js/ file except workers is actually loaded.
const html = readFileSync(path.join(root, 'index.html'), 'utf8');
const loaded = new Set();
for (const [, ref] of html.matchAll(/<(?:script[^>]*\ssrc|link[^>]*\shref)="([^"]+)"/g)) {
  if (/^(https?:|data:|#)/.test(ref)) continue;
  const file = ref.split(/[?#]/)[0];
  loaded.add(file);
  if (!existsSync(path.join(root, file))) err(`index.html loads ${ref}, which does not exist`);
}
const versions = new Set([...html.matchAll(/\?v=(\w+)/g)].map((m) => m[1]));
if (versions.size > 1) err(`index.html mixes cache-busting versions (${[...versions].join(', ')}); give every ?v= the same new number`);
const WORKERS = new Set(['tts-worker.js', 'mespeak.bundle.js']);
for (const f of jsFiles) {
  if (!WORKERS.has(f) && !loaded.has(`js/${f}`)) warn(`js/${f} is not loaded by index.html; add a <script> tag or delete it`);
}

// 3. Content in js/data.js is consistent.
let data;
try {
  const code = readFileSync(path.join(root, 'js/data.js'), 'utf8');
  data = vm.runInNewContext(`${code}\n;({ SQUARES, SCENES })`, { console }, { filename: 'js/data.js' });
} catch (e) {
  err(`js/data.js could not be loaded on its own: ${e.message}`);
}

const scenesSrc = readFileSync(path.join(root, 'js/scenes.js'), 'utf8');
const mgBlock = scenesSrc.slice(scenesSrc.indexOf('const MINIGAMES'));
const minigames = new Set([...mgBlock.matchAll(/^ {2}(\w+)\s*(?::|\()/gm)].map((m) => m[1]));

const PNG_SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const MAX_PNG_BYTES = 1.5 * 1024 * 1024;
function checkPng(rel) {
  const buf = readFileSync(path.join(root, rel));
  if (!buf.subarray(0, 8).equals(PNG_SIG)) { err(`${rel} is not a real PNG (maybe a JPG renamed to .png)`); return null; }
  if (buf.length > MAX_PNG_BYTES) warn(`${rel} is ${(buf.length / 1048576).toFixed(1)} MB; please shrink it below 1.5 MB so the game loads fast`);
  return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
}

if (data) {
  const { SQUARES, SCENES } = data;
  const slugs = SQUARES.filter((s) => s.type === 'street').map((s) => s.slug);
  const seen = new Set();
  for (const slug of slugs) {
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) err(`street slug "${slug}" must be lowercase letters, digits and dashes`);
    if (seen.has(slug)) err(`street slug "${slug}" is used twice`);
    seen.add(slug);
    if (!SCENES[slug]) err(`street "${slug}" has no entry in SCENES in js/data.js`);
  }
  for (const [slug, sc] of Object.entries(SCENES)) {
    if (!seen.has(slug)) err(`SCENES has "${slug}", but no street on the board uses that slug`);
    if (minigames.size && !minigames.has(sc.game)) err(`SCENES.${slug}.game is "${sc.game}", but MINIGAMES in js/scenes.js has no such type (has: ${[...minigames].join(', ')})`);
    for (const face of ['normal', 'angry']) {
      const rel = `assets/characters/${sc.character}_${face}.png`;
      if (!existsSync(path.join(root, rel))) warn(`${rel} is missing (street "${slug}" falls back to an emoji)`);
    }
  }

  // 4. Asset folders contain only files the game knows about.
  const charNames = new Set(Object.values(SCENES).map((s) => s.character));
  const charDir = path.join(root, 'assets/characters');
  if (existsSync(charDir)) {
    for (const f of readdirSync(charDir)) {
      const m = f.match(/^([a-z0-9_]+)_(normal|angry)\.png$/);
      if (!m) { err(`assets/characters/${f} is badly named; use <character>_normal.png or <character>_angry.png (lowercase, underscores)`); continue; }
      if (!charNames.has(m[1])) warn(`assets/characters/${f} is not used by any street in SCENES`);
      checkPng(`assets/characters/${f}`);
    }
  }
  const bgDir = path.join(root, 'assets/backgrounds');
  if (existsSync(bgDir)) {
    for (const f of readdirSync(bgDir)) {
      const m = f.match(/^(.+)\.png$/);
      if (!m || !seen.has(m[1])) { err(`assets/backgrounds/${f} must be named <street-slug>.png; slugs are: ${slugs.join(', ')}`); continue; }
      const dim = checkPng(`assets/backgrounds/${f}`);
      if (dim && Math.abs(dim.w / dim.h - 16 / 9) > 0.05) warn(`assets/backgrounds/${f} is ${dim.w}x${dim.h}; backgrounds should be 16:9`);
    }
  }
}

// 5. Big files bloat every clone forever. Warn about anything over 5 MB.
const BIG = 5 * 1024 * 1024;
const tracked = execFileSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8' }).split('\0').filter(Boolean);
for (const f of tracked) {
  const full = path.join(root, f);
  if (existsSync(full) && statSync(full).size > BIG) warn(`${f} is ${(statSync(full).size / 1048576).toFixed(1)} MB; keep files under 5 MB (link big videos and zips from a release or drive instead)`);
}

// 6. No secrets.
const SECRET = /(sk-[A-Za-z0-9_-]{20,}|xi-api-key\s*[:=]\s*['"][^'"]{8,}|AKIA[0-9A-Z]{16}|ghp_[A-Za-z0-9]{30,})/;
for (const f of jsFiles) {
  if (SECRET.test(readFileSync(path.join(root, 'js', f), 'utf8'))) err(`js/${f} looks like it contains an API key. Never commit keys.`);
}
if (existsSync(path.join(root, '.env'))) err('.env must not be committed');

for (const w of warnings) console.log(`WARN  ${w}`);
for (const e of errors) console.log(`ERROR ${e}`);
console.log(`\n${errors.length} error(s), ${warnings.length} warning(s)`);
process.exit(errors.length ? 1 : 0);
