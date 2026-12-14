const fs = require('node:fs');
const path = require('node:path');
const dest = path.resolve('public/vendor');
fs.mkdirSync(dest, { recursive: true });
// Production always uses the pinned, verified current engine. No legacy fallback.
const { languages } = require('../public/core.js');
const {root: generated, lock, verified} = require('./engine.cjs').verifyBundle();
const tableRoot = path.join(generated, 'tables');
fs.cpSync(generated, path.join(dest, 'modern-engine'), {recursive:true});
const engineManifest = {kind:'modular',version:verified.version,scripts:['modern-engine/liblouis.js'],tables:'tables.json',source:lock};
fs.writeFileSync(path.join(dest,'engine-manifest.json'),JSON.stringify(engineManifest,null,2));
const tables = {};
function add(name) {
  if (Object.hasOwn(tables, name)) return;
  const source = fs.readFileSync(path.join(tableRoot, name), 'utf8');
  tables[name] = source;
  for (const match of source.matchAll(/^\s*include\s+([^\s#]+)/gm)) add(match[1]);
}
add('unicode.dis');
for (const lang of languages) add(lang.table);
fs.writeFileSync(path.join(dest, 'tables.json'), JSON.stringify(tables));
console.log(`Bundled ${Object.keys(tables).length} translation table files.`);
const brf = Array(64).fill(null); brf[0] = ' ';
for (const match of fs.readFileSync(path.join(tableRoot, 'en-us-brf.dis'), 'utf8').matchAll(/^display\s+(\S+)\s+([1-6]+)\s*$/gm)) {
  const cell = [...match[2]].reduce((value, dot) => value | (1 << (Number(dot) - 1)), 0);
  brf[cell] = match[1] === '\\\\' ? '\\' : match[1];
}
if (brf.some(char => !char || char.length !== 1) || new Set(brf).size !== 64) throw new Error('Incomplete upstream BRF display table.');
fs.writeFileSync(path.join(dest, 'brf-map.json'), JSON.stringify(brf));

const pdf = path.dirname(require.resolve('pdfjs-dist/package.json'));
const pdfAssets = path.join(dest, 'pdf');
fs.mkdirSync(pdfAssets, { recursive: true });
for (const directory of ['cmaps', 'iccs', 'standard_fonts', 'wasm']) {
  fs.cpSync(path.join(pdf, directory), path.join(pdfAssets, directory), { recursive: true });
}
fs.copyFileSync(path.join(pdf, 'build/pdf.worker.min.mjs'), path.join(pdfAssets, 'pdf.worker.min.mjs'));
fs.copyFileSync(path.join(pdf, 'LICENSE'), path.join(pdfAssets, 'LICENSE'));
for (const [name, license] of [['pdf-lib', 'LICENSE.md'], ['@pdf-lib/standard-fonts', 'LICENSE.md'], ['@pdf-lib/upng', 'LICENSE']]) {
  fs.copyFileSync(path.resolve('node_modules', name, license), path.join(pdfAssets, `${path.basename(name)}-LICENSE.txt`));
}
