// Type-checks the whole workspace through the root tsconfig.json's project
// references, and fails unless every package's own sources were examined.
//
// A solution-style tsconfig with `files: []` checks nothing on its own and
// still exits 0, which is how type errors once piled up behind a "clean"
// typecheck. So this never trusts the exit code alone: it forces a full
// build (no incremental state to go stale) and counts the files tsc lists.
import { spawnSync } from 'node:child_process';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT_DIR = fileURLToPath(new URL('../', import.meta.url));
const TSC = join(ROOT_DIR, 'node_modules', '.bin', 'tsc');

// Each must have at least one of its own source files examined
const PACKAGES = ['packages/shared/src', 'apps/app/src', 'apps/portal/src'];

const result = spawnSync(TSC, ['-b', '--force', '--listFiles'], {
  cwd: ROOT_DIR,
  encoding: 'utf8',
  maxBuffer: 64 * 1024 * 1024,
});

if (result.error) {
  console.error(`typecheck: could not run tsc: ${result.error.message}`);
  process.exit(1);
}

const lines = `${result.stdout ?? ''}\n${result.stderr ?? ''}`.split(/\r?\n/);
const examined = new Set();
const messages = [];

for (const line of lines) {
  const trimmed = line.trim();
  if (trimmed === '') {
    continue;
  }
  // --listFiles prints one absolute path per line; everything else is a diagnostic
  if (trimmed.startsWith(ROOT_DIR) && !/\(\d+,\d+\): /.test(trimmed)) {
    examined.add(relative(ROOT_DIR, trimmed).split(sep).join('/'));
  } else {
    messages.push(line);
  }
}

if (messages.length > 0) {
  console.error(messages.join('\n'));
}

const own = examined.size === 0 ? [] : [...examined].filter((file) => !file.includes('node_modules/'));
const missing = PACKAGES.filter((dir) => !own.some((file) => file.startsWith(`${dir}/`)));

if (examined.size === 0 || missing.length > 0) {
  console.error(
    examined.size === 0
      ? '\ntypecheck FAILED: tsc examined no files at all. The root tsconfig.json is not reaching the projects.'
      : `\ntypecheck FAILED: tsc examined none of the files in ${missing.join(', ')}. Check the project references.`,
  );
  process.exit(1);
}

if (result.status !== 0) {
  console.error(`\ntypecheck FAILED: tsc exited with ${result.status}.`);
  process.exit(result.status || 1);
}

const counts = PACKAGES.map((dir) => `${dir.split('/')[1]} ${own.filter((file) => file.startsWith(`${dir}/`)).length}`);
console.log(`typecheck: OK, ${own.length} workspace files examined (${counts.join(', ')}).`);
