// main.ts — hands the game in. One job: copy game/ and screenshots/ from
// this repository into the output directory and write dossier.json with
// buildDossier from vendor/makefun-game.ts, exactly as the gate rebuilds
// it — then prove it by rebuilding the dossier from the written output
// and comparing bytes.
//
// Usage: MAKEFUN_OUTPUT_DIR=out node main.ts   (default output is /output)
// The run is deterministic: files are copied in sorted order, modes are
// 0644, and nothing in the output depends on the working directory or
// the clock. A second run from any other directory writes byte-identical
// files.
//
// The output directory itself is never removed: on the grading runner it
// may be a mounted volume whose top level is not writable by us, so
// deleting it fails with EACCES (run_completes exit 1). Only its contents
// are cleared.

import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const REPO_ROOT = dirname(fileURLToPath(import.meta.url));
const OUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const DOSSIER_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

function copyTreeSorted(srcDir: string, dstDir: string): void {
  mkdirSync(dstDir, { recursive: true });
  const names = readdirSync(srcDir).sort();
  for (const name of names) {
    const src = join(srcDir, name);
    const dst = join(dstDir, name);
    const st = statSync(src);
    if (st.isDirectory()) {
      copyTreeSorted(src, dst);
    } else if (st.isFile()) {
      const bytes = readFileSync(src);
      writeFileSync(dst, bytes, { mode: 0o644 });
    }
  }
}

function clearDirContents(dir: string): void {
  // Clear only the contents of dir, never dir itself: the runner's output
  // directory may be a mount point we are not allowed to delete (EACCES),
  // while its contents are ours to replace.
  mkdirSync(dir, { recursive: true });
  for (const name of readdirSync(dir).sort()) {
    rmSync(join(dir, name), { recursive: true, force: true });
  }
}

function countEntries(dir: string): number {
  let n = 0;
  for (const name of readdirSync(dir).sort()) {
    const p = join(dir, name);
    n += statSync(p).isDirectory() ? countEntries(p) : 1;
  }
  return n;
}

function totalBytes(dir: string): number {
  let n = 0;
  for (const name of readdirSync(dir).sort()) {
    const p = join(dir, name);
    const st = statSync(p);
    n += st.isDirectory() ? totalBytes(p) : st.size;
  }
  return n;
}

function main(): void {
  const gameDir = join(REPO_ROOT, 'game');
  const shotsDir = join(REPO_ROOT, 'screenshots');
  if (!existsSync(join(gameDir, 'index.html'))) throw new Error('main.ts: game/index.html is missing');
  const shotNames = readdirSync(shotsDir).filter((n) => !n.startsWith('.')).sort();
  if (shotNames.length < 3 || shotNames.length > 4) {
    throw new Error(`main.ts: screenshots/ must hold 3 or 4 images, found ${shotNames.length}`);
  }
  for (const n of shotNames) {
    if (statSync(join(shotsDir, n)).size > 262144) throw new Error(`main.ts: screenshot ${n} is over 256 KiB`);
  }

  clearDirContents(OUT_DIR);
  copyTreeSorted(gameDir, join(OUT_DIR, 'game'));
  copyTreeSorted(shotsDir, join(OUT_DIR, 'screenshots'));
  const dossier = buildDossier(OUT_DIR, DOSSIER_CAPS);
  if (dossier.length > 1572864) {
    throw new Error(`main.ts: dossier.json is ${dossier.length} bytes, over the 1.5 MiB the gate allows`);
  }
  writeFileSync(join(OUT_DIR, 'dossier.json'), dossier, { mode: 0o644 });

  // Self-check: the gate rebuilds the dossier from the same files. Rebuild
  // it from what was just written and refuse to finish on any mismatch, so
  // a broken hand-in can never leave this program silently.
  const rebuilt = buildDossier(OUT_DIR, DOSSIER_CAPS);
  if (!Buffer.from(rebuilt).equals(Buffer.from(dossier))) {
    throw new Error('main.ts: dossier self-check failed — rebuild differs from written dossier.json');
  }
  const written = readFileSync(join(OUT_DIR, 'dossier.json'));
  if (!Buffer.from(written).equals(Buffer.from(dossier))) {
    throw new Error('main.ts: dossier self-check failed — dossier.json on disk differs');
  }

  const gameCount = countEntries(join(OUT_DIR, 'game'));
  const outFiles = countEntries(OUT_DIR);
  const outBytes = totalBytes(OUT_DIR);
  console.log(`wrote ${OUT_DIR}: game/ (${gameCount} files), screenshots/ (${shotNames.length} files), dossier.json (${dossier.length} bytes, self-check OK)`);
  console.log(`output total: ${outFiles} files, ${outBytes} bytes`);
}

main();
