import path from 'node:path';

const posix = path.posix;

// The imports that are rewritten: from '...', import '...', import('...') and vi.mock('...').
// Only relative ones (starting with ./ or ../) are matched, so packages are never touched.
const IMPORT = /(\bfrom\s+|\bimport\s+|\bimport\(\s*|\bvi\.mock\(\s*)(['"])(\.{1,2}\/[^'"\n]*)\2/g;

// An import leaves out the ending of the file ('./x01' for x01.ts, './session.svelte' for
// session.svelte.ts), so these are tried in turn.
const SUFFIXES = ['', '.ts', '.js', '/index.ts'];

function resolve(spec, fromFile, files) {
  const base = posix.join(posix.dirname(fromFile), spec);
  for (const suffix of SUFFIXES) {
    if (files.has(base + suffix)) return { target: base + suffix, suffix };
  }
  return null;
}

// The new import, written the same way as the old one: the same ending left out.
function specifierFor(fromFile, target, suffix) {
  const withoutSuffix = suffix && target.endsWith(suffix) ? target.slice(0, -suffix.length) : target;
  const rel = posix.relative(posix.dirname(fromFile), withoutSuffix);
  return rel.startsWith('./') || rel.startsWith('../') ? rel : './' + rel;
}

// files: a Map of path -> text, for every file. moves: a Map of old path -> new path.
// Nothing is changed in the maps it is given. It returns every file under its new path, with the
// imports fixed, and a report of what changed.
export function planMoves(files, moves) {
  const destinations = new Set();
  for (const [from, to] of moves) {
    if (!files.has(from)) throw new Error(`${from} does not exist`);
    if (from === to) throw new Error(`${from} is already there`);
    if (destinations.has(to)) throw new Error(`Two files would be moved to ${to}`);
    destinations.add(to);
    if (files.has(to) && !moves.has(to)) throw new Error(`${to} already exists`);
  }

  const result = new Map();
  const changed = [];
  const unresolved = [];

  for (const [oldPath, content] of files) {
    const newPath = moves.get(oldPath) ?? oldPath;
    const edits = [];

    const rewritten = content.replace(IMPORT, (match, lead, quote, spec) => {
      const found = resolve(spec, oldPath, files);
      if (!found) {
        unresolved.push({ file: oldPath, spec });
        return match;
      }
      const targetNew = moves.get(found.target) ?? found.target;
      const next = specifierFor(newPath, targetNew, found.suffix);
      if (next === spec) return match;
      edits.push({ from: spec, to: next });
      return `${lead}${quote}${next}${quote}`;
    });

    if (edits.length > 0) changed.push({ file: oldPath, newFile: newPath, edits });
    result.set(newPath, rewritten);
  }

  return { files: result, moved: [...moves], changed, unresolved };
}