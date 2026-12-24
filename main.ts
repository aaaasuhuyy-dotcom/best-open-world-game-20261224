// Turtleback Market's hand-in program (Node 22, standard library only).
//
// The game itself is the static site in game/ — plain HTML and ES modules
// a browser opens offline, no build step and no network. This program
// copies game/ and screenshots/ next to wherever the grader expects them
// (/output, or MAKEFUN_OUTPUT_DIR when running locally) and writes the
// dossier.json summary with the vendored make.fun library, under the
// scorer's caps. If anything breaks a cap it says exactly what and where,
// and exits non-zero without writing a dossier.
//
// Try it locally:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play it locally: node serve.ts   then open http://localhost:8080

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's ceilings: dossier text, at most four screenshots of at most
// 256 KiB each, and a game tree of at most 993 entries / 48 MiB with no
// path longer than 1000 bytes.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(outputDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outputDir, 'game'), { recursive: true });
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
if (existsSync(join(repoRoot, 'screenshots'))) {
  cpSync(join(repoRoot, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(outputDir, 'dossier.json'), buildDossier(outputDir, caps));
  console.log('main.ts: game/, screenshots/ and dossier.json written to', outputDir);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error('main.ts: no dossier.json written. Problems found:');
  for (const problem of listProblems(outputDir)) console.error('  ' + problem);
  console.error(`  (buildDossier stopped at: ${err.message})`);
  process.exitCode = 1;
}

// Walk the copied tree and report every cap a file breaks, so one local run
// shows the whole list instead of only the first refusal.
function listProblems(dir: string): string[] {
  const problems: string[] = [];
  const gameDir = join(dir, 'game');
  let entries = 0;
  let totalBytes = 0;
  let sawIndex = false;
  const stack = [''];
  while (stack.length > 0) {
    const rel = stack.pop() as string;
    let listing;
    try {
      listing = readdirSync(rel === '' ? gameDir : join(gameDir, rel), { withFileTypes: true });
    } catch {
      problems.push(`game/${rel} cannot be read`);
      continue;
    }
    for (const entry of listing) {
      const path = rel === '' ? entry.name : `${rel}/${entry.name}`;
      entries += 1;
      if (Buffer.byteLength(path) > (caps.game_path_max_bytes ?? 1000)) {
        problems.push(`game/${path} path is ${Buffer.byteLength(path)} bytes (max ${caps.game_path_max_bytes})`);
      }
      const stat = lstatSync(join(gameDir, path));
      if (stat.isDirectory()) stack.push(path);
      else if (stat.isFile()) {
        totalBytes += stat.size;
        if (path === 'index.html') sawIndex = true;
      } else {
        problems.push(`game/${path} is a link or special file; game/ holds plain files only`);
      }
    }
  }
  if (!sawIndex) problems.push('game/index.html is missing');
  if (entries > (caps.game_max_files ?? Infinity)) {
    problems.push(`game/ has ${entries} entries (max ${caps.game_max_files})`);
  }
  if (totalBytes > (caps.game_max_bytes ?? Infinity)) {
    problems.push(`game/ files total ${totalBytes} bytes (max ${caps.game_max_bytes})`);
  }

  const shotsDir = join(dir, 'screenshots');
  let shots: string[] = [];
  try {
    shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
  } catch {
    problems.push('screenshots/ is missing or unreadable');
  }
  if (shots.length === 0) problems.push('screenshots/ holds no image (the first by name is the cover)');
  if (shots.length > (caps.screenshots?.max ?? 4)) {
    problems.push(`screenshots/ has ${shots.length} files (max ${caps.screenshots?.max}): ${shots.join(', ')}`);
  }
  for (const name of shots) {
    const bytes = lstatSync(join(shotsDir, name)).size;
    if (bytes > (caps.screenshots?.max_bytes ?? 262144)) {
      problems.push(`screenshots/${name} is ${bytes} bytes (max ${caps.screenshots?.max_bytes})`);
    }
  }
  return problems;
}
