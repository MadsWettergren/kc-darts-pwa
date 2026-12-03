#!/usr/bin/env node
// Moves files with git, and fixes every relative import that points at them or out of them.
//
//   node scripts/move.mjs --dry src/ids.ts=src/platform/ids.ts src/viewport.ts=src/platform/viewport.ts
//   node scripts/move.mjs       src/ids.ts=src/platform/ids.ts src/viewport.ts=src/platform/viewport.ts
//
// --dry only shows what would happen. Without it, the script refuses to run when there are
// uncommitted changes, so a result you do not like is always undone with: git reset --hard
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { planMoves } from './rewriteImports.mjs';

const TEXT = new Set(['.ts', '.js', '.mjs', '.svelte', '.css', '.json', '.svg', '.html']);

const args = process.argv.slice(2);
const dry = args.includes('--dry');
const pairs = args.filter((arg) => arg !== '--dry');

function fail(message) {
  console.error(message);
  process.exit(1);
}

if (pairs.length === 0) {
  fail('Usage: node scripts/move.mjs [--dry] old=new [old=new ...]\nExample: node scripts/move.mjs --dry src/ids.ts=src/platform/ids.ts');
}
if (!fs.existsSync('package.json') || !fs.existsSync('src')) {
  fail('Run this from the project root, the folder with package.json and src.');
}

const moves = new Map();
for (const pair of pairs) {
  const [from, to, ...rest] = pair.split('=');
  if (!from || !to || rest.length > 0) fail(`Not a pair of paths: ${pair}`);
  moves.set(from.replaceAll('\\', '/'), to.replaceAll('\\', '/'));
}

function listFiles(dir) {
  const found = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.posix.join(dir, entry.name);
    if (entry.isDirectory()) found.push(...listFiles(full));
    else found.push(full);
  }
  return found;
}

const files = new Map();
for (const file of listFiles('src')) {
  files.set(file, TEXT.has(path.extname(file)) ? fs.readFileSync(file, 'utf8') : '');
}

if (!dry) {
  const dirty = execFileSync('git', ['status', '--porcelain', '--untracked-files=no'], {
    encoding: 'utf8',
  }).trim();
  if (dirty) {
    fail(`There are uncommitted changes. Commit them first, so the move can be undone with: git reset --hard\n\n${dirty}`);
  }
}

let plan;
try {
  plan = planMoves(files, moves);
} catch (error) {
  fail(error.message);
}

console.log(`${dry ? 'Would move' : 'Moving'} ${plan.moved.length} files:`);
for (const [from, to] of plan.moved) console.log(`  ${from}  ->  ${to}`);

console.log(`\n${plan.changed.length} files have imports that change:`);
for (const { newFile, edits } of plan.changed) {
  console.log(`  ${newFile} (${edits.length})`);
  if (dry) for (const edit of edits) console.log(`      '${edit.from}'  ->  '${edit.to}'`);
}

if (plan.unresolved.length > 0) {
  console.warn('\nImports that could not be found (left as they were):');
  for (const { file, spec } of plan.unresolved) console.warn(`  ${file}: '${spec}'`);
}

if (dry) {
  console.log('\nNothing was changed (--dry).');
  process.exit(0);
}

for (const [from, to] of plan.moved) {
  fs.mkdirSync(path.dirname(to), { recursive: true });
  execFileSync('git', ['mv', from, to], { stdio: 'inherit' });
}
for (const { newFile } of plan.changed) fs.writeFileSync(newFile, plan.files.get(newFile));

console.log('\nDone. Now run:\n  npm run check\n  npm run test:run');