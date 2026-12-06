// Fails when a colour literal appears outside a token file in code the
// portal loads. Every colour comes from a token: apps/portal/src/styles/tokens.css
// for the portal, packages/shared/src/styles/tokens.css for the phone app.
// A line can opt out with the marker `colour-literal-ok` and a reason.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT_DIR = fileURLToPath(new URL('../', import.meta.url));
const TOKEN_FILES = new Set([
  'apps/portal/src/styles/tokens.css',
  'packages/shared/src/styles/tokens.css',
]);
const SCAN_ROOTS = ['apps/portal/src', 'packages/shared/src'];
const CHECKED_EXTENSIONS = new Set(['.css', '.ts', '.tsx']);
const ALLOW_MARKER = 'colour-literal-ok';
// Hex colours, and rgb()/hsl() with literal channels (not var() inside them)
const COLOUR_LITERAL = /#[0-9a-fA-F]{3,8}\b(?![\w-])|\b(?:rgba?|hsla?)\(\s*\d/;
// A '#' that is an id or anchor in TS (e.g. '#root', href="#x"), not a colour
const NOT_A_COLOUR = /['"`]#(?![0-9a-fA-F]{3,8}['"`])[a-zA-Z][\w-]*['"`]/;

function collect(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((entry) => {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) return collect(full);
    return CHECKED_EXTENSIONS.has(extname(entry)) ? [full] : [];
  });
}

const violations = [];
for (const root of SCAN_ROOTS) {
  for (const file of collect(join(ROOT_DIR, root))) {
    const rel = relative(ROOT_DIR, file).split(sep).join('/');
    if (TOKEN_FILES.has(rel)) continue;
    readFileSync(file, 'utf-8')
      .split('\n')
      .forEach((line, index) => {
        if (line.includes(ALLOW_MARKER)) return;
        const code = extname(file) === '.css' ? line.replace(/\/\*.*?\*\//g, '') : line;
        if (COLOUR_LITERAL.test(code) && !NOT_A_COLOUR.test(code)) {
          violations.push(`${rel}:${index + 1}: ${line.trim()}`);
        }
      });
  }
}

if (violations.length > 0) {
  console.error('Colour literals outside the token files. Add a token and use var():\n');
  for (const v of violations) console.error(`  ${v}`);
  process.exit(1);
}
console.log('colour check: every colour comes from a token file.');
