import './style.css';
import { Document, Packer, Paragraph, TextRun } from 'docx';
import mammoth from 'mammoth/mammoth.browser';
import { createTranslator } from './translator';
import { initializeOffline } from './offline';
import { mountPdfWorkspace } from './pdf-workspace';

for (const name of ['core.js', 'documents.js', 'publication.js']) await import(/* @vite-ignore */ new URL(name, document.baseURI).href);
const core = window.BrailleCore, publication = window.BraillePublication, $ = id => document.getElementById(id);
const translate = createTranslator();
let result = null, records = null, generation = 0, importing = false, activeJob = null;
for (const lang of core.languages) $('language').add(new Option(lang.name, lang.id));
mountPdfWorkspace($('pdf-workspace'), core.languages);
function status(message, error = false) { $('status').textContent = message; $('status').classList.toggle('error', error); }
function controls() {
  for (const id of ['copy', 'txt', 'word', 'json']) $(id).disabled = !result;
  for (const id of ['brf', 'pef']) $(id).disabled = !result?.braille;
  $('translate').disabled = importing || !!activeJob;
  $('file').disabled = importing || !!activeJob;
  $('cancel').hidden = !activeJob;
  $('progress').hidden = !activeJob;
}
function invalidate(keepRecords = true) {
  generation++; activeJob?.abort(); activeJob = null; result = null;
  if (!keepRecords) records = null;
  $('output').value = ''; $('metadata').textContent = 'Powered by Liblouis';
  $('count').textContent = `${$('source').value.length.toLocaleString()} / 1,000,000`;
  $('source-info').textContent = records ? `${records.length.toLocaleString()} structured records; reference metadata retained.` : 'Plain text. Editing an imported structured document detaches its references.';
  const backward = $('direction').value === 'backward';
  const sourceLanguage = $('language').value === 'en-g2' ? 'en' : $('language').value;
  $('source').lang = backward ? 'und-Brai' : sourceLanguage;
  $('output').lang = backward ? sourceLanguage : 'und-Brai';
  $('output-label').textContent = backward ? 'Print text (back-translation)' : 'Unicode Braille';
  $('output').classList.toggle('print-output', backward);
  controls(); status('');
}
$('source').addEventListener('input', () => invalidate(false));
for (const id of ['language', 'direction']) $(id).addEventListener('change', () => invalidate());
$('sample').onclick = () => { $('source').value = $('direction').value === 'backward' ? '⠁⠃⠉' : core.languages.find(x => x.id === $('language').value).sample; invalidate(false); };
$('cancel').onclick = () => { invalidate(); status('Translation cancelled. Source text and references were kept.'); $('source').focus(); };
$('translate').onclick = async () => {
  if (importing || activeJob) return;
  const revision = generation, controller = new AbortController(); activeJob = controller;
  result = null; controls(); $('progress').value = 0; status('Translating on your device…');
  try {
    const next = await translate({ text: $('source').value, ...(records ? { records } : {}), language: $('language').value, direction: $('direction').value }, {
      document: true, signal: controller.signal, onProgress: ({ done, total }) => {
        if (revision !== generation) return;
        $('progress').value = done / total; status(`Translated ${done.toLocaleString()} of ${total.toLocaleString()} paragraphs / records.`);
      }
    });
    if (revision !== generation) return;
    result = next; $('output').value = next.output;
    $('metadata').textContent = `Liblouis ${next.engine} · ${next.table} · expert validation pending`;
    status('Translation ready. Review the output before publishing.');
  } catch (error) { if (revision === generation) status(error.message, error.name !== 'AbortError'); }
  finally { if (activeJob === controller) activeJob = null; controls(); }
};
function download(blob, name) {
  const url = URL.createObjectURL(blob), a = document.createElement('a'); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}
$('copy').onclick = async () => { try { await navigator.clipboard.writeText(result.output); status('Output copied.'); } catch { status('Clipboard unavailable. Select the output and copy it manually.', true); } };
$('txt').onclick = () => download(new Blob([result.output], { type: 'text/plain;charset=utf-8' }), `translation-${result.language}.txt`);
$('json').onclick = () => download(new Blob([JSON.stringify(result, null, 2)], { type: 'application/json' }), `translation-${result.language}.json`);
$('word').onclick = async () => {
  if (!result) return; const snapshot = result;
  try {
    const doc = new Document({ creator: 'Braille Translator', title: 'Braille translation', sections: [{ children: snapshot.output.split('\n').map(text => new Paragraph({ children: [new TextRun({ text, font: snapshot.direction === 'backward' ? 'Aptos' : 'Segoe UI Symbol', size: 28 })], spacing: { after: 120 } })) }] });
    download(await Packer.toBlob(doc), `translation-${snapshot.language}.docx`); status('Word document exported. Unicode Braille requires a compatible font.');
  } catch (error) { status(`Word export failed: ${error.message}`, true); }
};
let brfMap;
async function exportPages(format) {
  if (!result?.braille) return;
  try {
    const layout = publication.paginate(result.braille, { cols: Number($('cols').value), rows: Number($('rows').value), firstPage: Number($('first-page').value), pageNumbers: $('number-pages').checked, duplex: $('duplex').checked, overflow: $('split-cells').checked ? 'split' : 'error' });
    let content;
    if (format === 'brf') {
      if (!brfMap) { const response = await fetch(new URL('vendor/brf-map.json', document.baseURI)); if (!response.ok) throw new Error('The BRF display map could not load.'); brfMap = await response.json(); }
      content = publication.brf(layout, brfMap);
    } else content = publication.pef(layout, { language: result.language, title: 'Braille translation', description: `Liblouis ${result.engine}, ${result.table}; independent validation pending.` });
    download(new Blob([content], { type: format === 'brf' ? 'text/plain' : 'application/x-pef+xml' }), `braille-${result.language}.${format}`);
    status(`${format.toUpperCase()} exported: ${layout.pages.length} page(s). Physical embosser validation is pending.`);
  } catch (error) { status(error.message, true); }
}
$('brf').onclick = () => exportPages('brf'); $('pef').onclick = () => exportPages('pef');
$('file').onchange = async event => {
  const file = event.target.files[0]; if (!file) return; invalidate(false);
  const revision = generation; importing = true; controls();
  try {
    if (file.size > 5 * 1024 * 1024) throw new Error('Choose a file smaller than 5 MB.');
    const ext = file.name.toLowerCase().split('.').pop();
    if (!['docx', 'txt', 'json'].includes(ext)) throw new Error('Choose a .docx, .txt or structured .json file.');
    let text, importedRecords = null;
    if (ext === 'json') {
      const data = JSON.parse(await file.text());
      if (!['braille-translator/source@1', 'braille-translator/document@1'].includes(data.schema) || !Array.isArray(data.records)) throw new Error('Use a Braille Translator structured source/export JSON document.');
      importedRecords = data.schema === 'braille-translator/document@1' ? data.records.map(record => record.source) : data.records;
      importedRecords = window.BrailleDocuments.recordsFrom({ records: importedRecords }); text = importedRecords.map(record => record.text).join('\n');
    } else text = ext === 'docx' ? (await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() })).value : await file.text();
    if (text.length > 1000000) throw new Error('This document exceeds 1,000,000 characters.');
    if (revision !== generation) return;
    $('source').value = text; records = importedRecords; invalidate();
    status(importedRecords ? 'Structured source and reference metadata imported.' : 'Text imported. Formatting, headers and images are not preserved.');
  } catch (error) { if (revision === generation) status(error.message, true); }
  finally { importing = false; controls(); event.target.value = ''; }
};
$('sample').disabled = false; invalidate();
$('source').addEventListener('keydown',event=>{if(event.key==='Enter'&&(event.ctrlKey||event.metaKey)&&!$('translate').disabled){event.preventDefault();$('translate').click();}});
initializeOffline({ status: $('offline-status'), installButton: $('install') });
