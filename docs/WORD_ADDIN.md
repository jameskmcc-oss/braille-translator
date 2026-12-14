# Install and use the Word add-in

Download the current [Word add-in manifest](https://jameskmcc-oss.github.io/braille-translator/word-addin/manifest.xml). For Windows, save the [installer](https://jameskmcc-oss.github.io/braille-translator/word-addin/Install-WordAddin.ps1) and [uninstaller](https://jameskmcc-oss.github.io/braille-translator/word-addin/Uninstall-WordAddin.ps1) beside it. If you already sideloaded the add-in, install the updated manifest so Word loads the Braille ribbon tab and the context-menu command.

Follow [INSTALL.md](../public/word-addin/INSTALL.md) for Windows and Word web setup, requirements, permissions and removal. This is a sideloadable Office add-in, not a Microsoft Marketplace submission. Internet is required to load its hosted assets and Microsoft's Office.js.

Select text in Word and choose **Translate to Braille** from the **Braille** ribbon tab or the right-click menu. Word inserts a Braille paragraph after the selection and keeps the original text. The command uses the selection’s proofing language and the text’s script to choose among the bundled Braille tables. If multiple languages share a script, set the proofing language under **Review > Language**. English uses UEB Grade 1. The command handles one supported Braille language per selection. Use the **Braille** tab for text formatted with a heading style, since Word on Windows omits custom context-menu commands there. [Microsoft’s Office context-menu reference](https://learn.microsoft.com/en-us/javascript/api/manifest/officemenu)

For a preview or manual language choice, choose **Preview Braille** on the **Braille** tab. Read the selection, choose the language, translate, then choose **Insert after source**. To replace the selection, check the replacement option first.

The add-in uses the same local translation worker as the web app and displays engine/table metadata. It requests ReadWriteDocument permission for the selected-text workflow. It sends no selection text to a translation API.

Use **Convert a PDF book to Braille** in the task pane to translate a PDF independently of the current Word document. It offers the same source-line review, visual PDF proof and embosser exports as the web app. See [PDF books and embossing](PDF_BOOKS.md).

The full software release includes installation assets and tested application flows; independent language certification, physical embosser verification and native Bridge integration remain open work. See the release notes and [validation evidence](VALIDATION.md) for the exact host testing performed.

References: [Microsoft's sideload instructions](https://learn.microsoft.com/en-us/office/dev/add-ins/testing/sideload-office-add-ins-for-testing), [manifest validation](https://learn.microsoft.com/en-us/office/dev/add-ins/testing/troubleshoot-manifest).
