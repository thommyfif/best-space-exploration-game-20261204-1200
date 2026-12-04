// NEBULA CARTOGRAPHER — main.ts
// The entrypoint: copies game/ and screenshots/ from this repository into
// the output directory and writes dossier.json with the kit's
// buildDossier, so the dossier is byte for byte what the scorer rebuilds.
// Runs on Node 22 with the standard library only; no install, no network.
//
// Output permissions (the grader reads /output as another user): every
// file written here is mode 0644 and every directory 0755, set on the
// children only — never on the output directory itself.

import { chmodSync, cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Clear only the three entries this program owns, never the directory.
for (const name of ['game', 'screenshots', 'dossier.json']) {
  const target = join(outDir, name);
  if (existsSync(target)) rmSync(target, { recursive: true, force: true });
}
mkdirSync(outDir, { recursive: true });

cpSync(join(repoRoot, 'game'), join(outDir, 'game'), { recursive: true });
cpSync(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });

// Permissions: files 0644, directories 0755, from the moment they exist.
// fixModes chmods a directory's children; the two top-level directories
// get their own chmod here. The output directory itself is never touched.
function fixModes(dir: string): void {
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    const st = statSync(path);
    if (st.isDirectory()) {
      chmodSync(path, 0o755);
      fixModes(path);
    } else {
      chmodSync(path, 0o644);
    }
  }
}
chmodSync(join(outDir, 'game'), 0o755);
chmodSync(join(outDir, 'screenshots'), 0o755);
fixModes(join(outDir, 'game'));
fixModes(join(outDir, 'screenshots'));

const dossier = buildDossier(outDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
});
writeFileSync(join(outDir, 'dossier.json'), dossier);
chmodSync(join(outDir, 'dossier.json'), 0o644);
