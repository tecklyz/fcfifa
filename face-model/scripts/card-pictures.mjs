// Makes the ready-made card pictures in public/cards, using the game itself in a hidden Chrome.
// Run it again whenever a face, a club's home kit or a default name changes:
//   npm run dev                                    (in another window)
//   node face-model/scripts/card-pictures.mjs [address of the game]
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const URL_ = process.argv[2] || 'http://localhost:5173/',
  CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  OUT = join(dirname(dirname(dirname(fileURLToPath(import.meta.url)))), 'public/cards'),
  PORT = 9391,
  TABS = 3,
  prof = mkdtempSync(join(tmpdir(), 'cards-')),
  wait = (ms) => new Promise((r) => setTimeout(r, ms));
const chrome = spawn(
  CHROME,
  ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${prof}`, '--no-first-run', '--use-angle=metal', 'about:blank'],
  { stdio: 'ignore' },
);
async function tab() {
  const t = await (await fetch(`http://127.0.0.1:${PORT}/json/new?${URL_}`, { method: 'PUT' })).json(),
    w = new WebSocket(t.webSocketDebuggerUrl),
    waiting = {};
  let n = 0;
  await new Promise((r) => (w.onopen = r));
  w.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.id) waiting[m.id](m);
  };
  const run = async (expression) => {
    const m = await new Promise((r) => {
      waiting[++n] = r;
      w.send(JSON.stringify({ id: n, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true } }));
    });
    if (m.error || m.result.exceptionDetails) throw new Error(JSON.stringify(m.error || m.result.exceptionDetails).slice(0, 500));
    return m.result.result.value;
  };
  const game = (body) => run(`import(new URL('src/game.js', location.href).href).then(async (G) => { ${body} })`);
  // the page has to start the game itself: asking for a module earlier loads them in the wrong order
  for (let i = 0; i < 60 && !(await run(`location.href !== 'about:blank' && document.readyState === 'complete'`)); i++) await wait(250);
  for (let i = 0; ; i++) {
    if (await game('return G.realReady() && G.all.every((p) => p.realBody)').catch(() => false)) return game;
    if (i > 60) throw new Error('The game did not load at ' + URL_);
    await wait(250);
  }
}
try {
  for (let i = 0; i < 40; i++) {
    if (await fetch(`http://127.0.0.1:${PORT}/json`).catch(() => null)) break;
    await wait(250);
  }
  const tabs = await Promise.all(Array.from({ length: TABS }, tab));
  const { version, list } = await tabs[0](`const M = new Map();
    G.DR_PAGES.forEach((_, i) => G.drPool(i).forEach((x) => M.set(x.a + '#' + x.n, [x.a, x.n, G.nmOf(x.a, x.n) || '', G.cardFile(x.a, x.n)])));
    return { version: G.FACE_VERSION, list: [...M.values()] }`);
  const pics = [];
  let next = 0;
  await Promise.all(
    tabs.map(async (game) => {
      while (next < list.length) {
        const part = list.slice(next, (next += 20));
        const got = await game(`return ${JSON.stringify(part)}.map(([a, n]) => G.drawCardFace(a, n))`);
        got.forEach((u, i) => {
          if (!u || !u.startsWith('data:image/webp;base64,')) throw new Error('No picture for ' + part[i]);
          pics.push([part[i], Buffer.from(u.split(',')[1], 'base64')]);
        });
      }
    }),
  );
  // written only once every picture is there, so a failed run changes nothing
  rmSync(OUT, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });
  for (const [[, , , file], b] of pics) writeFileSync(join(OUT, file), b);
  writeFileSync(join(OUT, 'index.json'), JSON.stringify({ version, players: Object.fromEntries(list.map(([a, n, nm]) => [a + '#' + n, nm])) }));
  console.log(`${pics.length} pictures, ${(pics.reduce((s, p) => s + p[1].length, 0) / 1e6).toFixed(1)} MB, face version ${version}`);
} finally {
  chrome.kill();
  await wait(500);
  rmSync(prof, { recursive: true, force: true, maxRetries: 5 });
}
process.exit(0);
