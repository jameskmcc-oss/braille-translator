import './word.css';
import { createTranslator } from './translator';
import { createWordHost } from './word-host';
import { mountPdfWorkspace } from './pdf-workspace';

const $ = id => document.getElementById(id);
const host = createWordHost();
const translate = createTranslator();
let source = '', result = null, revision = 0, connected = false, busy = false;
function status(message, error = false) {
  $('status').textContent = message;
  $('status').classList.toggle('error', error);
}
function controls() {
  $('read').disabled = !connected || busy;
  $('language').disabled = !connected || busy;
  $('translate').disabled = !connected || busy || !source;
  $('insert').disabled = !result || busy;
  $('replace').disabled = !result || busy || !$('replace-consent').checked;
}
function clearResult() {
  revision++;
  result = null;
  $('output').value = '';
  $('metadata').textContent = 'Translations run locally on your device.';
  $('replace-consent').checked = false;
  $('source').lang = $('language').value === 'en-g2' ? 'en' : $('language').value;
  $('output').lang = 'und-Brai';
  controls();
}
async function action(work) {
  if (busy) return;
  busy = true; controls();
  try { await work(); }
  catch (error) { status(error.message || 'Word could not complete this action.', true); }
  finally { busy = false; controls(); }
}
$('language').onchange = () => { clearResult(); status('Language changed. Translate the selection again.'); };
$('replace-consent').onchange = controls;
$('read').onclick = () => action(async () => {
  source = ''; $('source').value = ''; $('count').textContent = '0 / 20,000 characters'; clearResult();
  const text = await host.readSelection();
  if (text.length > 20000) throw new Error('Select a shorter passage: at most 20,000 characters.');
  source = text;
  $('source').value = text;
  $('count').textContent = `${text.length.toLocaleString()} / 20,000 characters`;
  status('Selection loaded. Choose its language, then translate.');
});
$('translate').onclick = () => action(async () => {
  clearResult();
  const current = revision;
  status('Translating locally…');
  const next = await translate({ text: source, language: $('language').value });
  if (current !== revision) return;
  result = next;
  $('output').value = next.braille;
  $('metadata').textContent = `Liblouis ${next.engine} · ${next.table}`;
  status('Preview ready. Review the Braille before inserting.');
});
function write(replace) {
  return action(async () => {
    if (!result || (replace && !$('replace-consent').checked)) return;
    await host.write({ source, braille: result.braille, replace });
    clearResult();
    source = ''; $('source').value = ''; $('count').textContent = '0 / 20,000 characters';
    status(replace ? 'Selected source replaced with Braille. Use Word Undo to restore it.' : 'Braille inserted after the source. Your source text was kept.');
  });
}
$('insert').onclick = () => write(false);
$('replace').onclick = () => write(true);

try {
  await import(/* @vite-ignore */ new URL('core.js', document.baseURI).href);
  for (const language of window.BrailleCore.languages) $('language').add(new Option(language.name, language.id));
  mountPdfWorkspace($('pdf-workspace'), window.BrailleCore.languages);
  $('source').lang = 'en'; $('output').lang = 'und-Brai';
  await host.ready();
  connected = true;
  controls();
  status('Ready. Select source text in Word, then choose Read selected text.');
} catch (error) { status(error.message, true); }
