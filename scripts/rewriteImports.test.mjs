import { describe, expect, it } from 'vitest';
import { planMoves } from './rewriteImports.mjs';

const map = (object) => new Map(Object.entries(object));

describe('planMoves', () => {
  it('moves a file and updates the files that import it', () => {
    const plan = planMoves(
      map({ 'src/a.ts': "import { x } from './b';\n", 'src/b.ts': 'export const x = 1;\n' }),
      map({ 'src/b.ts': 'src/lib/b.ts' }),
    );
    expect(plan.files.get('src/a.ts')).toBe("import { x } from './lib/b';\n");
    expect(plan.files.get('src/lib/b.ts')).toBe('export const x = 1;\n');
    expect(plan.files.has('src/b.ts')).toBe(false);
    expect(plan.moved).toEqual([['src/b.ts', 'src/lib/b.ts']]);
    expect(plan.changed).toEqual([
      { file: 'src/a.ts', newFile: 'src/a.ts', edits: [{ from: './b', to: './lib/b' }] },
    ]);
    expect(plan.unresolved).toEqual([]);
  });

  it("fixes the imports inside the file that moves", () => {
    const plan = planMoves(
      map({ 'src/b.ts': "import { c } from './c';\n", 'src/c.ts': 'export const c = 1;\n' }),
      map({ 'src/b.ts': 'src/lib/b.ts' }),
    );
    expect(plan.files.get('src/lib/b.ts')).toBe("import { c } from '../c';\n");
  });

  it('fixes the imports of a file that moves up a level', () => {
    const plan = planMoves(
      map({ 'src/lib/b.ts': "import { c } from '../c';\n", 'src/c.ts': 'export const c = 1;\n' }),
      map({ 'src/lib/b.ts': 'src/b.ts' }),
    );
    expect(plan.files.get('src/b.ts')).toBe("import { c } from './c';\n");
  });

  it('leaves the imports between files that move together alone', () => {
    const plan = planMoves(
      map({ 'src/a.ts': "import { x } from './b';\n", 'src/b.ts': 'export const x = 1;\n' }),
      map({ 'src/a.ts': 'src/lib/a.ts', 'src/b.ts': 'src/lib/b.ts' }),
    );
    expect(plan.files.get('src/lib/a.ts')).toBe("import { x } from './b';\n");
    expect(plan.changed).toEqual([]);
    expect(plan.moved).toHaveLength(2);
  });

  it('writes the new import the same way as the old one: the same ending left out', () => {
    const plan = planMoves(
      map({
        'src/App.svelte':
          '<script lang="ts">\n' +
          "  import Game from './screens/Game.svelte';\n" +
          "  import { session } from './session.svelte';\n" +
          '</script>\n',
        'src/screens/Game.svelte': '',
        'src/session.svelte.ts': 'export const session = 1;\n',
      }),
      map({
        'src/screens/Game.svelte': 'src/screens/games/Game.svelte',
        'src/session.svelte.ts': 'src/app/session.svelte.ts',
      }),
    );
    expect(plan.files.get('src/App.svelte')).toBe(
      '<script lang="ts">\n' +
        "  import Game from './screens/games/Game.svelte';\n" +
        "  import { session } from './app/session.svelte';\n" +
        '</script>\n',
    );
  });

  it('handles every kind of import, and keeps the quotes as they were', () => {
    const before =
      "import './b';\n" +
      'import type { T } from "./b";\n' +
      "export { x } from './b';\n" +
      "const lazy = () => import('./b');\n" +
      "vi.mock('./b');\n" +
      'import {\n  one,\n  two,\n} from \'./b\';\n';
    const plan = planMoves(
      map({ 'src/a.ts': before, 'src/b.ts': '' }),
      map({ 'src/b.ts': 'src/lib/b.ts' }),
    );
    expect(plan.files.get('src/a.ts')).toBe(
      "import './lib/b';\n" +
        'import type { T } from "./lib/b";\n' +
        "export { x } from './lib/b';\n" +
        "const lazy = () => import('./lib/b');\n" +
        "vi.mock('./lib/b');\n" +
        "import {\n  one,\n  two,\n} from './lib/b';\n",
    );
    expect(plan.changed[0].edits).toHaveLength(6);
  });

  it('never touches packages or virtual modules', () => {
    const code =
      "import Dexie from 'dexie';\n" +
      "import 'fake-indexeddb/auto';\n" +
      "import { registerSW } from 'virtual:pwa-register';\n";
    const plan = planMoves(
      map({ 'src/a.ts': code, 'src/b.ts': '' }),
      map({ 'src/b.ts': 'src/lib/b.ts' }),
    );
    expect(plan.files.get('src/a.ts')).toBe(code);
    expect(plan.changed).toEqual([]);
    expect(plan.unresolved).toEqual([]);
  });

  it('follows a folder that is imported through its index file', () => {
    const plan = planMoves(
      map({ 'src/a.ts': "import { x } from './lib';\n", 'src/lib/index.ts': 'export const x = 1;\n' }),
      map({ 'src/lib/index.ts': 'src/other/index.ts' }),
    );
    expect(plan.files.get('src/a.ts')).toBe("import { x } from './other';\n");
  });

  it('reports an import it cannot find, and leaves it as it was', () => {
    const plan = planMoves(
      map({ 'src/a.ts': "import { x } from './missing';\n", 'src/b.ts': '' }),
      map({ 'src/b.ts': 'src/lib/b.ts' }),
    );
    expect(plan.files.get('src/a.ts')).toBe("import { x } from './missing';\n");
    expect(plan.unresolved).toEqual([{ file: 'src/a.ts', spec: './missing' }]);
  });

  it('refuses a file that does not exist', () => {
    expect(() => planMoves(map({ 'src/a.ts': '' }), map({ 'src/nope.ts': 'src/x.ts' }))).toThrow(
      /does not exist/,
    );
  });

  it('refuses to overwrite a file that is there', () => {
    expect(() =>
      planMoves(map({ 'src/a.ts': '', 'src/b.ts': '' }), map({ 'src/a.ts': 'src/b.ts' })),
    ).toThrow(/already exists/);
  });

  it('refuses two files going to the same place', () => {
    expect(() =>
      planMoves(
        map({ 'src/a.ts': '', 'src/b.ts': '' }),
        map({ 'src/a.ts': 'src/c.ts', 'src/b.ts': 'src/c.ts' }),
      ),
    ).toThrow(/Two files/);
  });

  it('refuses a move to the same place', () => {
    expect(() => planMoves(map({ 'src/a.ts': '' }), map({ 'src/a.ts': 'src/a.ts' }))).toThrow(
      /already there/,
    );
  });

  it('does not change the maps it is given', () => {
    const files = map({ 'src/a.ts': "import { x } from './b';\n", 'src/b.ts': '' });
    const moves = map({ 'src/b.ts': 'src/lib/b.ts' });
    planMoves(files, moves);
    expect([...files]).toEqual([
      ['src/a.ts', "import { x } from './b';\n"],
      ['src/b.ts', ''],
    ]);
    expect([...moves]).toEqual([['src/b.ts', 'src/lib/b.ts']]);
  });
});