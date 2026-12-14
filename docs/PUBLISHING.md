# Publishing exports

For source-line references, visual proofs and a book production checklist, see [PDF books and embossing](PDF_BOOKS.md).

The publishing module accepts six-dot Unicode Braille and produces bounded rows/pages. Configure cells per line, lines per page, duplex PEF and optional UEB numeral page numbers. Page numbering reserves the last row. Paragraph blank lines and explicit page breaks survive. Overlong words cause an error unless the user explicitly permits cell splitting; no language-specific hyphen sign is invented.

BRF output uses the mapping from the bundled upstream en-us-brf.dis, with CRLF rows and form-feed page separators. This mapping is North American and must match the receiving driver. Eight-dot cells are rejected instead of truncated.

PEF output uses the [PEF 1.0 specification](https://braillespecs.github.io/pef/pef-specification.html), the 2008 namespace, Unicode Braille rows, page dimensions and Dublin Core metadata. XML metadata is escaped and row spaces become Unicode blank Braille cells. The format represents pages; it does not certify language correctness or physical embosser compatibility.

No physical tests or expert language-specific layout review have been completed. Those are deferred by the user until development is finished. Automated BRF/PEF layout and browser export checks pass; see VALIDATION.md for software evidence and INDEPENDENT_REVIEW.md for the deferred tactile acceptance procedure.
