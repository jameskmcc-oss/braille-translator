import './pdf-workspace.css';
import { createTranslator } from './translator';

const template = `
  <summary>Convert a PDF book to Braille</summary>
  <p>Choose a PDF with selectable text. The book stays on this device.</p>
  <label for="pdf-file">Source PDF</label>
  <input id="pdf-file" type="file" accept=".pdf,application/pdf">
  <label id="pdf-language-label" for="pdf-language-toggle">PDF language / Braille profile</label>
  <button id="pdf-language-toggle" type="button" aria-labelledby="pdf-language-label pdf-language-current" aria-controls="pdf-language" aria-expanded="false"><span id="pdf-language-current"></span><span aria-hidden="true">▾</span></button>
  <select id="pdf-language" size="7" aria-labelledby="pdf-language-label" hidden></select>
  <button id="pdf-translate" disabled>Translate PDF</button>
  <div id="pdf-review" hidden>
    <label for="pdf-page">Source PDF page to review</label>
    <select id="pdf-page"></select>
    <p id="pdf-page-info"></p>
    <div id="pdf-transcription" hidden>
      <label for="pdf-transcript">Transcription for this image-only page</label>
      <textarea id="pdf-transcript" rows="5" spellcheck="false" placeholder="Paste checked text for this page, one source line per row."></textarea>
      <label><input id="pdf-blank-page" type="checkbox"> This page is blank or decorative</label>
    </div>
    <label for="pdf-source">Source lines in extraction order</label>
    <textarea id="pdf-source" rows="5" dir="auto" wrap="off" readonly></textarea>
    <label for="pdf-output">Braille in the same line order</label>
    <textarea id="pdf-output" rows="5" dir="ltr" lang="und-Brai" wrap="off" readonly></textarea>
    <button id="pdf-map" disabled>Download line references</button>
    <button id="pdf-proof" disabled>Download visual PDF proof</button>
    <p>The proof keeps the source page size and artwork for sighted layout review. Braille is fitted to the source text positions.</p>
    <details class="pdf-emboss">
      <summary>Prepare BRF or PEF for an embosser</summary>
      <p>Match the dimensions to your paper and embosser. Lines that exceed the chosen width continue on another row. Each source page starts a new embosser page.</p>
      <label for="pdf-cols">Cells per line</label><input id="pdf-cols" type="number" value="40" min="8" max="120">
      <label for="pdf-rows">Lines per page</label><input id="pdf-rows" type="number" value="25" min="4" max="60">
      <label><input id="pdf-duplex" type="checkbox"> Duplex PEF</label>
      <label><input id="pdf-number" type="checkbox"> Number embosser pages (UEB)</label>
      <button id="pdf-brf" disabled>Export book BRF</button>
      <button id="pdf-pef" disabled>Export book PEF</button>
      <p>Choose the North American Braille ASCII mapping for BRF. Have a qualified reader review the transcription, arrange accessible graphics, and check a sample by touch before running the book.</p>
    </details>
  </div>
  <p id="pdf-status" role="status" aria-live="polite"></p>`;

function download(blob, name) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function mountPdfWorkspace(element, languages) {
  element.innerHTML = template;
  const $ = name => element.querySelector(`#pdf-${name}`);
  const translate = createTranslator();
  let book, result, busy = false;
  const languageList = $('language'), languageButton = $('language-toggle');
  for (const language of languages) languageList.add(new Option(language.name, language.id));
  languageList.selectedIndex = 0;
  function showLanguageList(open) {
    languageList.hidden = !open;
    languageButton.setAttribute('aria-expanded', String(open));
    (open ? languageList : languageButton).focus();
  }
  $('language-current').textContent = languageList.selectedOptions[0].text;
  languageButton.onclick = () => showLanguageList(languageList.hidden);
  languageList.onclick = () => showLanguageList(false);
  languageList.onkeydown = event => {
    if (event.key === 'Escape' || event.key === 'Enter') {
      event.preventDefault();
      showLanguageList(false);
    }
  };
  const status = (message, error = false) => {
    $('status').textContent = message;
    $('status').classList.toggle('error', error);
  };
  function controls() {
    for (const name of ['file', 'language', 'language-toggle', 'blank-page']) $(name).disabled = busy;
    $('transcript').disabled = busy || $('blank-page').checked;
    $('translate').disabled = busy || !book || book.pages.some(page => page.needsTranscript && !page.lines.length && !page.blankConfirmed)
      || !book.pages.some(page => page.lines.length);
    $('review').hidden = !book;
    for (const name of ['proof', 'map']) $(name).disabled = busy || !result;
    for (const name of ['brf', 'pef']) $(name).disabled = busy || !result;
  }
  function showPage() {
    if (!book) return;
    const index = Number($('page').value);
    const page = book.pages[index];
    $('transcription').hidden = !page.needsTranscript;
    $('transcript').value = page.transcript ?? '';
    $('blank-page').checked = page.blankConfirmed ?? false;
    $('transcript').disabled = busy || $('blank-page').checked;
    $('source').value = page.lines.map(line => line.text).join('\n');
    $('source').lang = $('language').value === 'en-g2' ? 'en' : $('language').value;
    $('output').value = result?.pages[index].join('\n') ?? '';
    $('page-info').textContent = page.needsTranscript ? 'This page has no selectable text. Paste a checked transcription or a description of meaningful graphics.' : page.hasGraphics
      ? `${page.lines.length} source lines. Check the original page for illustrations or other graphics.`
      : `${page.lines.length} source lines.`;
  }
  function clearResult() {
    result = undefined;
    showPage();
    controls();
  }
  async function action(work) {
    if (busy) return;
    busy = true;
    controls();
    try { await work(); }
    catch (error) { status(error.message || 'PDF conversion failed.', true); }
    finally { busy = false; controls(); }
  }
  $('file').onchange = event => {
    const file = event.target.files[0];
    if (!file) return;
    return action(async () => {
      event.target.value = '';
      book = undefined;
      clearResult();
      status('Opening PDF on this device…');
      const { readPdfBook } = await import('./pdf-book');
      book = await readPdfBook(file, (page, total) => status(`Reading PDF page ${page} of ${total}…`));
      $('page').replaceChildren(...book.pages.map((page, index) => new Option(`Page ${page.number}${page.needsTranscript ? ' (image-only)' : ''}`, index)));
      const pending = book.pages.filter(page => page.needsTranscript);
      if (pending.length) $('page').value = String(pending[0].number - 1);
      showPage();
      status(pending.length
        ? `Imported ${book.pages.length} PDF pages. ${pending.length === 1 ? 'Page' : 'Pages'} ${pending.map(page => page.number).join(', ')}: no selectable text. Add a transcription or identify blank or decorative pages.`
        : `Imported ${book.pages.length} PDF pages and ${book.records.length} source lines. Check the line order against the original.`);
    });
  };
  languageList.onchange = () => {
    $('language-current').textContent = languageList.selectedOptions[0].text;
    clearResult();
    status('Translate using the selected PDF language.');
  };
  $('page').onchange = showPage;
  function updateTranscript() {
    const page = book.pages[Number($('page').value)];
    page.transcript = $('transcript').value;
    page.blankConfirmed = $('blank-page').checked;
    page.lines = !page.blankConfirmed && page.transcript.trim() ? page.transcript.replace(/\r\n?/g, '\n').split('\n').map((text, index) => ({
      id: `pdf-${page.number}-${index + 1}`, page: page.number, line: index + 1, text, positioned: false,
    })) : [];
    result = undefined;
    $('source').value = page.lines.map(line => line.text).join('\n');
    $('output').value = '';
    controls();
  }
  $('transcript').oninput = updateTranscript;
  $('blank-page').onchange = updateTranscript;
  $('translate').onclick = () => action(async () => {
    clearResult();
    status('Translating PDF lines on this device…');
    const { brailleByPage } = await import('./pdf-book');
    const translated = await translate({ records: book.pages.flatMap(page => page.lines), language: $('language').value }, {
      document: true, timeoutMs: 300000,
      onProgress: ({ done, total }) => {
        if (done === total || done % 100 === 0) status(`Translated ${done} of ${total} PDF lines…`);
      },
    });
    result = { translated, pages: brailleByPage(book, translated) };
    showPage();
    status('PDF translation ready for page-by-page review.');
  });
  $('map').onclick = () => {
    if (!result) return;
    const map = { ...result.translated, title: book.title, pages: book.pages.map(({ lines, transcript, ...page }) => page) };
    download(new Blob([JSON.stringify(map, null, 2)], { type: 'application/json' }), `${book.title}-braille-line-map.json`);
  };
  $('proof').onclick = () => action(async () => {
    if (!result) return;
    status('Preparing the visual PDF proof…');
    const { createPdfProof } = await import('./pdf-book');
    const proof = await createPdfProof(book, result.translated, (page, total) => status(`Preparing proof page ${page} of ${total}…`));
    download(proof, `${book.title}-braille-visual-proof.pdf`);
    status('Visual PDF proof downloaded.');
  });
  function emboss(format) {
    return action(async () => {
      if (!result) return;
      await import(/* @vite-ignore */ new URL('publication.js', document.baseURI).href);
      const publication = window.BraillePublication;
      const layout = publication.paginate(result.pages.map(lines => lines.join('\n')).join('\f'), {
        cols: $('cols').valueAsNumber, rows: $('rows').valueAsNumber, duplex: $('duplex').checked,
        pageNumbers: $('number').checked,
      });
      let text;
      if (format === 'brf') {
        const response = await fetch(new URL('vendor/brf-map.json', document.baseURI));
        if (!response.ok) throw new Error('The BRF display map could not load.');
        text = publication.brf(layout, await response.json());
      } else {
        text = publication.pef(layout, { title: book.title, language: result.translated.language });
      }
      download(new Blob([text], { type: format === 'brf' ? 'text/plain' : 'application/x-pef+xml' }), `${book.title}-braille.${format}`);
      status(`Exported ${layout.pages.length} embosser pages. Check a sample on your device before embossing the book.`);
    });
  }
  $('brf').onclick = () => emboss('brf');
  $('pef').onclick = () => emboss('pef');
  controls();
}
