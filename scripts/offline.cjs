const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
function buildOffline(directory='dist'){
const root=path.resolve(directory);
const files=['./','index.html','word.html','app.webmanifest','core.js','safe-engine.js','documents.js','publication.js','translator-worker.js','vendor/tables.json','vendor/brf-map.json','vendor/engine-manifest.json'];
function collect(directory) {
  if (!fs.existsSync(directory)) return;
  for(const entry of fs.readdirSync(directory,{withFileTypes:true})) {
    const file=path.join(directory,entry.name);
    if(entry.isDirectory())collect(file);else files.push(path.relative(root,file).replaceAll('\\','/'));
  }
}
collect(path.join(root,'assets'));collect(path.join(root,'icons'));
collect(path.join(root,'bridge'));
collect(path.join(root,'vendor/pdf'));
// New modular engine builds place their JS/WASM under this directory.
const modern=path.join(root,'vendor/modern-engine');
if(fs.existsSync(modern))for(const name of fs.readdirSync(modern))if(/\.(js|wasm)$/.test(name))files.push('vendor/modern-engine/'+name);
const unique=[...new Set(files)];
const revision=crypto.createHash('sha256');
const template=fs.readFileSync('scripts/service-worker.template.js','utf8');
revision.update(template);
for(const file of unique) { const target=file==='./'?'index.html':file;if(!fs.existsSync(path.join(root,target)))throw new Error(`Missing offline asset: ${target}`);revision.update(file);revision.update(fs.readFileSync(path.join(root,target))); }
const hash=revision.digest('hex').slice(0,20);
fs.writeFileSync(path.join(root,'service-worker.js'),`const CACHE_NAME=${JSON.stringify('braille-app-'+hash)};\nconst PRECACHE=${JSON.stringify(unique)};\n${template}`);
fs.writeFileSync(path.join(root,'offline-assets.json'),JSON.stringify({revision:hash,assets:unique},null,2));
console.log(`Offline cache ${hash}: ${unique.length} assets.`);
return {revision:hash,assets:unique};
}
if(require.main===module)buildOffline();
module.exports={buildOffline};
