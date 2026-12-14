# Install and use the Word add-in

Download **braille-translator-1.3.0-word-addin.zip** from the [v1.3.0 release](https://github.com/jameskmcc-oss/braille-translator/releases/tag/v1.3.0), then extract it. The ZIP contains the Office manifest, Windows registration/removal scripts and complete installation instructions. A standalone manifest is also included for Word on the web or administrator deployment.

Follow [INSTALL.md](../public/word-addin/INSTALL.md) for Windows and Word web setup, requirements, permissions and removal. This is a sideloadable Office add-in, not a Microsoft Marketplace submission. Internet is required to load its hosted assets and Microsoft's Office.js.

The Home tab's **Translate to Braille** button opens the task pane. Select text in Word, read it into the pane, choose its language, and translate. Review the preview. **Insert after source** keeps the original and appends a Braille paragraph. Replacement is separate and requires checking the replacement option. If the Word selection changes, insertion stops with instructions to re-read it.

The add-in uses the same local translation worker as the web app and displays engine/table metadata. It requests ReadWriteDocument permission for the selected-text workflow. It sends no selection text to a translation API.

Use **Convert a PDF book to Braille** in the task pane to translate a PDF independently of the current Word document. It offers the same source-line review, visual PDF proof and embosser exports as the web app. See [PDF books and embossing](PDF_BOOKS.md).

The full software release includes installation assets and tested application flows; independent language certification, physical embosser verification and native Bridge integration remain open work. See the release notes and [validation evidence](VALIDATION.md) for the exact host testing performed.

References: [Microsoft's sideload instructions](https://learn.microsoft.com/en-us/office/dev/add-ins/testing/sideload-office-add-ins-for-testing), [manifest validation](https://learn.microsoft.com/en-us/office/dev/add-ins/testing/troubleshoot-manifest).
