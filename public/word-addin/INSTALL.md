# Braille Translator for Microsoft Word 1.3.5

This release includes a sideloadable Office task-pane add-in. It is not a Microsoft Marketplace listing or an MSI installer. It uses the hosted HTTPS application, so internet access is required to load Office.js, the app and its tables. Translation itself runs locally.

## Word on Windows

Keep `manifest.xml` and `Install-WordAddin.ps1` together in a permanent folder. If you have a Word add-in ZIP, extract it into that folder. No Node.js installation is needed. In PowerShell from that folder run:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\Install-WordAddin.ps1
```

The script registers only this manifest for the current Windows user, using the same Office WEF Developer registry value as Microsoft's Office-Addin-Scripts registration tool. It does not change Office security policy or install a certificate. Restart Word, then open **Home > Add-ins > More Add-ins > Developer Add-ins** (wording varies) and choose Braille Translator. Keep the extracted folder: Office references the manifest there. Your organization may disable custom add-ins; ask its Microsoft 365 administrator if sideloading is unavailable.

To remove this registration:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\Uninstall-WordAddin.ps1
```

## Word on the web

Open a document, choose **Home > Add-ins > More Settings > Upload My Add-in**, and upload `manifest.xml`. Menu names depend on your Office version. If custom upload is disabled, an administrator can deploy the manifest through Microsoft 365 Integrated Apps.

## Use the add-in

Select the source text and choose **Translate to Braille** on the **Braille** ribbon tab or from the right-click menu. The command uses Word’s proofing language and the text’s script to choose a bundled table, then adds Braille after the selection. Set the proofing language under **Review > Language** when more than one language uses the same script. On Windows, use the **Braille** tab for text formatted with Word’s heading styles. [Microsoft’s Office context-menu reference](https://learn.microsoft.com/en-us/javascript/api/manifest/officemenu)

To preview or choose the language manually, use the task pane.

1. On Word's **Braille** tab, open **Preview Braille**.
2. Select source text in the document, then choose **Read selected text**.
3. Choose the source language and **Translate to Braille**.
4. Review the preview, then choose **Insert after source**. Your source is retained.
5. To replace source instead, expand **Replace source instead**, check the replacement option, then choose **Replace selected source**. Word Undo can restore the source.

If the Word selection changed after reading it, insertion is blocked. Select and read the source again. Maximum selection: 20,000 characters. Mixed scripts outside the chosen profile and unsupported symbols are rejected. Basic Latin text is accepted alongside Indian scripts, with behavior determined by that profile's upstream table.

## Requirements and limits

- Word with WordApi 1.1 support; current Microsoft 365 Word for Windows or web is recommended. The UI requires a modern browser/WebView2. Mac installation and host behavior have not been verified in this release.
- The manifest requests `ReadWriteDocument` so it can read your selection and insert text. The application sends no document text to a translation server and adds no analytics. Office itself uses Microsoft's services according to your Office account settings.
- Insertion uses plain Unicode Braille and requests Segoe UI Symbol. If unavailable, select a font covering Braille Patterns. Source formatting is not reproduced in the translation.
- Bundled Liblouis 3.40.0 tables still require independent language review. This release is not certified for publishing or embossing. Native Bridge integration remains a separate open task.

Help and updates: https://github.com/jameskmcc-oss/braille-translator

Microsoft reference: https://learn.microsoft.com/en-us/office/dev/add-ins/testing/sideload-office-add-ins-for-testing

Windows registration reference: https://github.com/OfficeDev/Office-Addin-Scripts/blob/master/packages/office-addin-dev-settings/src/dev-settings-windows.ts
