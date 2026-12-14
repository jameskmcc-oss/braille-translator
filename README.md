# Braille Translator

See [development status](docs/DEVELOPMENT_STATUS.md) for completed development and remaining engine, Bridge host and human-validation work.

English and Indian-language text to Unicode Braille, with private browser processing and Microsoft Word import/export.

**Full software release: v1.3.3**, including a sideloadable Microsoft Word add-in. It is not certified for accessible publishing or embossing. A qualified Braille reader must review output. This release uses a pinned Liblouis 3.40.0 WASM build with checked source/toolchain provenance; independent language validation remains pending.

- [Use the app](https://jameskmcc-oss.github.io/braille-translator/)
- [Issues](https://github.com/jameskmcc-oss/braille-translator/issues)
- [Roadmap](docs/ROADMAP.md)
- [Word and Bridge integration](docs/INTEGRATIONS.md)
- [Releases](https://github.com/jameskmcc-oss/braille-translator/releases)
- [Install the Word add-in](docs/WORD_ADDIN.md)

## Features

- 20 profiles: English UEB Grades 1/2 and 18 Indian-language profiles. New profiles and back-translation are experimental; see the [language inventory](docs/LANGUAGE_INVENTORY.md).
- Local translation in a Web Worker; no text upload, account, analytics or remote translation API.
- Import plain text from `.docx` and `.txt`; copy Braille or download `.txt` / `.docx`.
- Convert selectable-text PDF books from the web app or Word task pane. Review source and Braille lines by page, download a visual PDF proof, and export BRF or PEF for an embosser. See [PDF books and embossing](docs/PDF_BOOKS.md).
- Paragraph boundaries preserved. Explicit rejection of unsupported scripts and emoji.
- Document jobs with progress/cancellation and structured JSON that retains source, references and metadata.
- Configurable BRF/PEF exports, offline app caching and a read-only Bridge export adapter for host integration.
- Word task-pane add-in: read selection, preview, insert after source, or explicitly replace. Changed selections block insertion.

Each profile uses its bundled upstream table, which may differ in coverage and rules. These are selectable profiles, not a claim of validation for every word, script variant, or Indian language. Bodo, Dogri, Maithili and Santali are not enabled; supported script variants are listed explicitly in the inventory.

## Run locally

Install Node.js 22 or newer, then:

```sh
npm ci
npm run build
npm run preview
```

For development, run `node scripts/vendor.cjs` once, then `npm run dev`.

```sh
npm test
npm audit --audit-level=high
```

The built `dist` directory can be served by any static web server. Opening `index.html` with `file://` is not supported. After the first successful online load and offline-cache installation, the web app supports offline reload and translation. Word still requires Microsoft connectivity for Office.js. Translation executes locally.

## Word workflow

Use the [Word add-in](docs/WORD_ADDIN.md) inside Word, or import a `.docx` in the web app and export a new Braille `.docx`. The add-in preserves the source by default and requires an explicit choice to replace it. Use a font containing Braille Patterns (for example Segoe UI Symbol on Windows). File conversion handles text content; formatting, pictures, footnotes, headers and complex document structures are not preserved. Limits: 5 MB input file; web document jobs up to 1,000,000 characters / 50,000 records, with 20,000 characters per paragraph. Word selections remain limited to 20,000 characters.

## Architecture

`public/core.js` supplies language validation, paragraph handling and metadata. `public/translator-worker.js` loads Liblouis and a 47-file table bundle; `public/safe-engine.js` checks buffer lengths and complete input consumption. `src/translator.js` is the asynchronous browser interface. The Word task pane uses `src/word-host.js` for document access. Word file conversion stays in the browser. There is no application server or database.

CI tests translations, document-access logic, browser, offline, publishing and Word flows and the Office manifest. Main deploys to GitHub Pages. Stable version tags publish full GitHub releases with a website archive, Word add-in installation ZIP, standalone manifest and SHA-256 checksums. Release builds repeat those checks and enforce tag/package/manifest version agreement. Source archives are available from GitHub's tag. See `.github/workflows` and [validation evidence](docs/VALIDATION.md).

## Contributing and licensing

See [CONTRIBUTING.md](CONTRIBUTING.md). Application code is GPL-3.0-or-later. Liblouis and its tables retain their upstream licensing; see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). Keep upstream headers intact when redistributing or replacing the engine and tables.
