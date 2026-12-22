// Checks every module: imports point at real files, nothing is left unused, and
// the preload list in index.html matches what the app really loads.
//   node tests/site.test.mjs          check
//   node tests/site.test.mjs --fix    rewrite the preload list
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), rel = (f) => path.relative(root, f).split(path.sep).join('/');
let bad = 0;
const ok = (name, list) => { if (list.length) bad++; console.log(list.length ? 'FAIL' : 'ok  ', name, list.length ? '\n       ' + list.join('\n       ') : ''); };

function graph(entry) {
  const seen = [], missing = [];
  const visit = (f, from) => {
    if (seen.includes(f)) return;
    if (!fs.existsSync(f)) { missing.push(`${rel(from)} → ${rel(f)}`); return; }
    seen.push(f);
    for (const m of fs.readFileSync(f, 'utf8').matchAll(/^\s*(?:import|export)\s[^'"]*?['"](\.[^'"]+)['"]|new URL\('(\.[^']+\.js)', import\.meta\.url\)/gm)) visit(path.resolve(path.dirname(f), m[1] || m[2]), f);
  };
  visit(path.join(root, entry), root);
  return { seen, missing };
}
const files = (dir) => fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(`${dir}/${e.name}`) : e.name.endsWith('.js') ? [`${dir}/${e.name}`] : []));

for (const [entry, dir, keep] of [['js/main.js', 'js', /^js\/(games\/retired|data)\//], ['wonderland/js/main.js', 'wonderland/js', /^$/]]) {
  const g = graph(entry), used = g.seen.map(rel);
  ok(`${dir}: every import exists (${used.length} modules)`, g.missing);
  ok(`${dir}: no unused files`, files(dir).filter((f) => !used.includes(f) && !keep.test(f)));
}

const page = path.join(root, 'index.html'), html = fs.readFileSync(page, 'utf8');
const want = graph('js/main.js').seen.map(rel).filter((f) => !f.endsWith('.worker.js') && f !== 'js/main.js').sort();
const block = `<!-- preload: node tests/site.test.mjs --fix -->\n${want.map((f) => `  <link rel="modulepreload" href="${f}">`).join('\n')}\n  <!-- /preload -->`;
if (process.argv.includes('--fix')) {
  const re = /<!-- preload:[\s\S]*?<!-- \/preload -->/;
  fs.writeFileSync(page, re.test(html) ? html.replace(re, block) : html.replace('</head>', `  ${block}\n</head>`));
  console.log('preload list written');
} else ok('index.html preloads exactly the modules it needs', html.includes(block) ? [] : ['run: node tests/site.test.mjs --fix']);
console.log(bad ? `\n${bad} failed` : '\nall passed');
process.exit(bad ? 1 : 0);
