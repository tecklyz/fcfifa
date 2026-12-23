// Saves and restores versions of the face model.
//   node face-model/version.mjs list
//   node face-model/version.mjs save "what changed"   saves the faces in the game now as the next version
//   node face-model/version.mjs use 1                 puts version 1 back in the game
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url)),
  ROOT = dirname(HERE),
  SAVED = join(HERE, 'versions'),
  FILES = [
    'public/players',
    'src/data/player-faces.js',
    'src/data/player-shapes.js',
    'src/data/player-looks.js',
    'src/data/star-sculpts.js', // since version 4
    'src/data/ballon-dor.js', // since version 10
    'src/players/real-head.js',
    'src/players/real-body.js',
  ],
  LIVE = join(ROOT, 'src/data/face-version.js');
const versions = () =>
  existsSync(SAVED)
    ? readdirSync(SAVED)
        .filter((d) => /^v\d+$/.test(d))
        .map((d) => +d.slice(1))
        .sort((a, b) => a - b)
    : [];
const setLive = (n) => writeFileSync(LIVE, readFileSync(LIVE, 'utf8').replace(/FACE_VERSION = \d+/, 'FACE_VERSION = ' + n));
// every file under a path, so two versions can be compared
const walk = (p) =>
  readdirSync(p, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(p, e.name)) : [join(p, e.name)]));
// older versions don't have every file; what they lack they don't use, so the live one can stay
const inVersion = (n) => FILES.filter((f) => existsSync(join(SAVED, 'v' + n, f)));
const same = (n) =>
  inVersion(n).every((f) => {
    const a = join(ROOT, f),
      b = join(SAVED, 'v' + n, f),
      list = f.endsWith('.js') ? [''] : walk(a).map((x) => x.slice(a.length));
    return list.every((x) => existsSync(b + x) && readFileSync(a + x).equals(readFileSync(b + x)));
  });

const [cmd, arg] = process.argv.slice(2);
if (cmd === 'save') {
  if (!arg) throw new Error('Say what changed: version.mjs save "what changed"');
  const n = (versions().pop() || 0) + 1,
    to = join(SAVED, 'v' + n);
  mkdirSync(to, { recursive: true });
  for (const f of FILES) cpSync(join(ROOT, f), join(to, f), { recursive: true });
  writeFileSync(join(to, 'about.json'), JSON.stringify({ version: n, about: arg }, null, 2) + '\n');
  setLive(n);
  console.log(`Saved version ${n}`);
} else if (cmd === 'use') {
  const n = +arg;
  if (!versions().includes(n)) throw new Error('No version ' + arg);
  if (!versions().some(same)) throw new Error('The faces in the game are not saved yet. Run save first so nothing is lost');
  // the live files are saved, so they can be replaced completely
  for (const f of inVersion(n)) {
    rmSync(join(ROOT, f), { recursive: true });
    cpSync(join(SAVED, 'v' + n, f), join(ROOT, f), { recursive: true });
  }
  setLive(n);
  console.log(`Version ${n} is back in the game`);
} else
  for (const n of versions())
    console.log(`v${n}${same(n) ? ' (in the game)' : ''}: ${JSON.parse(readFileSync(join(SAVED, 'v' + n, 'about.json'))).about}`);
