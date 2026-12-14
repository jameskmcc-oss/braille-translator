# Braille Translator v1.3.3

Malayalam PDF translation uses six-dot computer Braille for email addresses and similar text, so those cells can be included in BRF and PEF downloads.

[Open the web app](https://jameskmcc-oss.github.io/braille-translator/) · [Install in Word](https://github.com/jameskmcc-oss/braille-translator/blob/v1.3.3/docs/WORD_ADDIN.md)

## Previous release v1.3.2

- Translate the selectable text of a PDF without stopping at image-only pages. The Braille PDF keeps the original image-only pages. BRF and PEF preserve the page break and leave an empty tactile page unless a transcription is added.
- The web app and Word pane show the loaded filename, use a plain-language profile label, and put the Braille PDF download next to the translation status. Previous and Next buttons make page review easier in Word.
- The embosser controls include an option to split words that exceed a full row. The line-reference download identifies source pages held as images.

[Open the web app](https://jameskmcc-oss.github.io/braille-translator/) · [Install in Word](https://github.com/jameskmcc-oss/braille-translator/blob/v1.3.2/docs/WORD_ADDIN.md)

## Previous release v1.3.1

- The PDF language picker opens an inline profile list in the web app and Word task pane.
- PDF import retains text with angled or zero-width geometry. The layout proof follows the source rotation when coordinates are available.
- Recognized Revathi-encoded Malayalam font faces convert to Unicode for review. Image-only pages accept a checked transcription or description before translation. Translation errors identify the PDF page and line.

[Open the web app](https://jameskmcc-oss.github.io/braille-translator/) · [Install in Word](https://github.com/jameskmcc-oss/braille-translator/blob/v1.3.1/docs/WORD_ADDIN.md)

## Previous release v1.3.0

Convert selectable-text PDF books to Braille in the web app and Microsoft Word task pane. PDF processing and translation run on the device.

- Compare source and Braille lines page by page. Download JSON with source page, line and position references.
- Download a visual PDF proof that retains source page dimensions and artwork. Braille follows the placement of the original text, including lines that flow around pictures.
- Export six-dot BRF or PEF with embosser dimensions, page breaks, optional numbering and duplex PEF. Long lines continue at word boundaries.
- Use the [PDF book guide](https://github.com/jameskmcc-oss/braille-translator/blob/v1.3.0/docs/PDF_BOOKS.md) for language review, tactile artwork and physical proofing. Scanned and image-only pages require a selectable-text edition. Check reading order, especially in complex layouts. The visual proof uses display dots and the embosser files carry text. Meaningful graphics require an accessible description or tactile companion.

## Downloads

- `braille-translator-1.3.0-word-addin.zip` contains the Windows registration and removal scripts, manifest and installation guide. The manifest points to the GitHub Pages deployment for this repository.
- `braille-translator-word-manifest.xml` is the standalone manifest for Word on the web and administrator deployment.
- `braille-translator-1.3.0-site.zip` contains the built app, engine source, licenses and documentation.
- `braille-translator-1.3.0-independent-review-kit.json` contains review forms for qualified readers.
- `SHA256SUMS.txt` contains checksums for the four files.

The release pipeline exercises both PDF entry points, source line mapping, artwork and dimensions in the visual proof, and BRF/PEF downloads. Physical embossing, independent language review and native Word host validation for the PDF workflow are separate acceptance steps.

[Open the web app](https://jameskmcc-oss.github.io/braille-translator/) · [Install in Word](https://github.com/jameskmcc-oss/braille-translator/blob/v1.3.0/docs/WORD_ADDIN.md)
