import './pdf-workspace.css';
import { createTranslator } from './translator';

const template = `
  <summary>Convert a PDF book to Braille</summary>
  <p>Convert the text in a PDF to Braille. Your file stays on this device.</p>
  <label for="pdf-file">Choose a PDF</label>
  <input id="pdf-file" type="file" accept=".pdf,application/pdf">
  <p id="pdf-filename" hidden></p>
  <label id="pdf-language-label" for="pdf-language-toggle">Text language and Braille grade</label>
  <button id="pdf-language-toggle" type="button" aria-labelledby="pdf-language-label pdf-language-current" aria-describedby="pdf-language-help" aria-controls="pdf-language" aria-expanded="false"><span id="pdf-language-current"></span><span aria-hidden="true">▾</span></button>
  <select id="pdf-language" size="7" aria-labelledby="pdf-language-label" hidden></select>
  <p id="pdf-language-help">Choose the language printed in your PDF.</p>
  <button id="pdf-translate" class="primary" disabled>Translate to Braille</button>
  <p id="pdf-status" role="status" aria-live="polite"></p>
  <div id="pdf-downloads" hidden>
    <button id="pdf-proof" disabled>Download Braille PDF</button>
    <button id="pdf-map" disabled>Download line references</button>
    <p>The Braille PDF keeps the original artwork and page sizes for visual review. Choose BRF or PEF below for embossing.</p>
  </div>
  <div id="pdf-review" hidden>
    <label for="pdf-page">Source PDF page to review</label>
    <div class="pdf-page-controls">
      <button id="pdf-previous" type="button">Previous</button>
      <select id="pdf-page"></select>
      <button id="pdf-next" type="button">Next</button>
    </div>
    <p id="pdf-page-info"></p>
    <details id="pdf-transcription" hidden>
      <summary>Add text for this image (optional)</summary>
      <label for="pdf-transcript">Transcription or image description</label>
      <textarea id="pdf-transcript" rows="5" spellcheck="false" placeholder="Paste checked text for this page, one source line per row."></textarea>
    </details>
    <div class="pdf-previews">
      <div><label for="pdf-source">Original text</label><textarea id="pdf-source" rows="5" dir="auto" wrap="off" readonly></textarea></div>
      <div><label for="pdf-output">Braille</label><textarea id="pdf-output" rows="5" dir="ltr" lang="und-Brai" wrap="off" readonly></textarea></div>
    </div>
    <details class="pdf-emboss">
      <summary>Download files for an embosser</summary>
      <p>Match the dimensions to your paper and embosser. Each source page starts a new embosser page. Image-only pages without a transcription leave an empty tactile page.</p>
      <div class="pdf-paper">
        <div><label for="pdf-cols">Cells per line</label><input id="pdf-cols" type="number" value="40" min="8" max="120"></div>
        <div><label for="pdf-rows">Lines per page</label><input id="pdf-rows" type="number" value="25" min="4" max="60"></div>
      </div>
      <label><input id="pdf-duplex" type="checkbox"> Duplex PEF</label>
      <label><input id="pdf-number" type="checkbox"> Number embosser pages (UEB)</label>
      <label><input id="pdf-split" type="checkbox"> Split words longer than one row</label>
      <button id="pdf-brf" disabled>Download BRF</button>
      <button id="pdf-pef" disabled>Download PEF</button>
      <p>BRF uses North American Braille ASCII. Have a qualified reader check a sample by touch before embossing the book.</p>
    </details>
  </div>`;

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
  const imageOnlyPages = () => book.pages.filter(page => page.imageOnly && !page.lines.length).map(page => page.number);
  function controls() {
    for (const name of ['file', 'language', 'language-toggle', 'transcript', 'page']) $(name).disabled = busy;
    const pageIndex = Number($('page').value);
    $('previous').disabled = busy || !book || pageIndex === 0;
    $('next').disabled = busy || !book || pageIndex === book.pages.length - 1;
    $('translate').disabled = busy || !book?.pages.some(page => page.lines.length);
    $('review').hidden = !book;
    $('downloads').hidden = !result;
    for (const name of ['proof', 'map']) $(name).disabled = busy || !result;
    for (const name of ['brf', 'pef']) $(name).disabled = busy || !result;
  }
  function showPage() {
    if (!book) return;
    const index = Number($('page').value);
    const page = book.pages[index];
    if ($('transcription').hidden || !page.imageOnly) $('transcription').open = false;
    $('transcription').hidden = !page.imageOnly;
    $('transcript').value = page.transcript ?? '';
    $('source').value = page.lines.map(line => line.text).join('\n');
    $('source').lang = $('language').value === 'en-g2' ? 'en' : $('language').value;
    $('output').value = result?.pages[index].join('\n') ?? '';
    $('page-info').textContent = page.imageOnly
      ? page.lines.length ? 'The image stays in the PDF. Your added text appears in the Braille preview and embosser files.'
        : 'This image stays as-is in the Braille PDF. You can add text for it now or leave its embosser page empty.'
      : page.hasGraphics ? `${page.lines.length} source lines. Artwork stays with the page in the PDF.`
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
      $('filename').hidden = true;
      clearResult();
      status('Opening PDF on this device…');
      const { readPdfBook } = await import('./pdf-book');
      book = await readPdfBook(file, (page, total) => status(`Reading PDF page ${page} of ${total}…`));
      $('filename').textContent = `${file.name} · ${book.pages.length} pages`;
      $('filename').hidden = false;
      $('page').replaceChildren(...book.pages.map((page, index) => new Option(`Page ${page.number}${page.imageOnly ? ' (image-only)' : ''}`, index)));
      const imagePages = imageOnlyPages();
      showPage();
      status(!book.records.length ? 'This PDF has no selectable text. Add text to any image-only page to start a translation.'
        : imagePages.length ? `Ready to translate. ${imagePages.length} image-only ${imagePages.length === 1 ? 'page stays' : 'pages stay'} in the PDF as-is.`
          : 'Ready to translate.');
    });
  };
  languageList.onchange = () => {
    $('language-current').textContent = languageList.selectedOptions[0].text;
    clearResult();
    status(book ? 'Ready to translate with the selected profile.' : '');
  };
  function selectPage(offset = 0) {
    $('page').selectedIndex += offset;
    showPage();
    controls();
  }
  $('page').onchange = () => selectPage();
  $('previous').onclick = () => selectPage(-1);
  $('next').onclick = () => selectPage(1);
  function updateTranscript() {
    const page = book.pages[Number($('page').value)];
    page.transcript = $('transcript').value;
    page.lines = page.transcript.trim() ? page.transcript.replace(/\r\n?/g, '\n').split('\n').map((text, index) => ({
      id: `pdf-${page.number}-${index + 1}`, page: page.number, line: index + 1, text, positioned: false,
    })) : [];
    result = undefined;
    $('source').value = page.lines.map(line => line.text).join('\n');
    $('output').value = '';
    status(page.lines.length ? 'Added text. Translate again to include it in the Braille.' : 'The original image will stay in the PDF.');
    controls();
  }
  $('transcript').oninput = updateTranscript;
  $('translate').onclick = () => action(async () => {
    clearResult();
    status('Translating PDF lines on this device…');
    const { brailleByPage } = await import('./pdf-book');
    const translated = await translate({ records: book.pages.flatMap(page => page.lines), language: $('language').value, sixDotComputer: true }, {
      document: true, timeoutMs: 300000,
      onProgress: ({ done, total }) => {
        if (done === total || done % 100 === 0) status(`Translated ${done} of ${total} PDF lines…`);
      },
    });
    result = { translated, pages: brailleByPage(book, translated) };
    showPage();
    status(`PDF translation ready for page-by-page review.${imageOnlyPages().length ? ' Image-only pages stay in the PDF as-is.' : ''}`);
  });
  $('map').onclick = () => {
    if (!result) return;
    const map = { ...result.translated, title: book.title, imageOnlyPages: imageOnlyPages(), pages: book.pages.map(({ lines, transcript, ...page }) => page) };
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
        pageNumbers: $('number').checked, overflow: $('split').checked ? 'split' : 'error',
      });
      let text;
      if (format === 'brf') {
        const response = await fetch(new URL('vendor/brf-map.json', document.baseURI));
        if (!response.ok) throw new Error('The BRF display map could not load.');
        text = publication.brf(layout, await response.json());
      } else {
        const images = imageOnlyPages();
        text = publication.pef(layout, { title: book.title, language: result.translated.language, ...(images.length && {
          description: `Source PDF pages ${images.join(', ')} contain artwork retained in the PDF. Their embosser pages have no transcription.`,
        }) });
      }
      download(new Blob([text], { type: format === 'brf' ? 'text/plain' : 'application/x-pef+xml' }), `${book.title}-braille.${format}`);
      status(`Exported ${layout.pages.length} embosser pages. Check a sample on your device before embossing the book.`);
    });
  }
  $('brf').onclick = () => emboss('brf');
  $('pef').onclick = () => emboss('pef');
  controls();
}
