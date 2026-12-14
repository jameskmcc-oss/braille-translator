"""Exercise the shared PDF workflow in the web app and the Word task pane."""
import json
import os
import subprocess
import sys
from pathlib import Path
from tempfile import TemporaryDirectory
from xml.etree import ElementTree as ET

from playwright.sync_api import expect, sync_playwright


def node(script, *paths):
    return subprocess.check_output(['node', '-e', script, *map(str, paths)], text=True)


CREATE_FIXTURE = '''
const { readFileSync, writeFileSync } = require('node:fs');
const { PDFDocument, StandardFonts, degrees, rgb } = require('pdf-lib');
(async () => {
  const book = await PDFDocument.create();
  const picture = await book.embedPng(readFileSync('public/word-addin/icon-16.png'));
  const first = book.addPage([320, 220]);
  first.drawRectangle({ x: 105, y: 150, width: 68, height: 55, color: rgb(0, 0, 1) });
  first.drawImage(picture, { x: 120, y: 160, width: 24, height: 24 });
  first.drawText('abc', { x: 26, y: 180, size: 16 });
  first.drawText('def', { x: 207, y: 180, size: 16 });
  first.drawText('Hello', { x: 26, y: 145, size: 16 });
  book.addPage([320, 220]).drawImage(picture, { x: 20, y: 20, width: 60, height: 60 });
  const third = book.addPage([220, 320]);
  third.drawText('ghi', { x: 26, y: 270, size: 16 });
  third.drawText('jkl', { x: 70, y: 180, size: 16, rotate: degrees(30) });
  writeFileSync(process.argv[1], await book.save());
  const scanned = await PDFDocument.create();
  const image = await scanned.embedPng(readFileSync('public/word-addin/icon-16.png'));
  scanned.addPage([220, 320]).drawImage(image, { x: 0, y: 0, width: 220, height: 320 });
  writeFileSync(process.argv[2], await scanned.save());
  const legacy = await PDFDocument.create();
  const legacyFont = await legacy.embedFont(StandardFonts.Helvetica, { customName: 'ML-Revathi-Normal' });
  legacy.addPage([220, 320]).drawText('tIcfw', { x: 26, y: 270, size: 16, font: legacyFont });
  writeFileSync(process.argv[3], await legacy.save());
})();
'''

CHECK_PROOF = '''
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { PDFDocument, PDFDict, PDFName, PDFNumber, PDFRawStream, decodePDFRawStream } = require('pdf-lib');
(async () => {
  const proof = await PDFDocument.load(readFileSync(process.argv[1]));
  const pages = proof.getPages();
  assert.deepEqual(pages.map(page => page.getSize()), [
    { width: 320, height: 220 }, { width: 320, height: 220 }, { width: 220, height: 320 }
  ]);
  const images = pages[0].node.Resources().lookup(PDFName.of('XObject'), PDFDict);
  const image = proof.context.lookup(images.entries()[0][1], PDFRawStream);
  const width = image.dict.lookup(PDFName.of('Width'), PDFNumber).asNumber();
  const pixels = decodePDFRawStream(image).decode();
  const rgb = (x, y) => [...pixels.slice((y * width + x) * 3, (y * width + x) * 3 + 3)];
  assert.deepEqual(rgb(108 * 2, 40 * 2), [0, 0, 255]);
  const keptImages = pages[1].node.Resources().lookup(PDFName.of('XObject'), PDFDict);
  const keptImage = proof.context.lookup(keptImages.entries()[0][1], PDFRawStream);
  assert.equal(keptImage.dict.lookup(PDFName.of('Width'), PDFNumber).asNumber(), 16,
    'the image-only page should keep its original embedded image');
  const hasBlack = (left, right) => {
    for (let y = 55; y < 80; y++) {
      for (let x = left * 2; x < right * 2; x++) {
        if (rgb(x, y).every(value => value < 30)) return true;
      }
    }
    return false;
  };
  assert.ok(hasBlack(26, 60) && hasBlack(207, 245), 'Braille dots must appear on both sides of the graphic');
})();
'''


def save_download(page, button, path):
    with page.expect_download() as event:
        page.locator(button).click()
    event.value.save_as(path)


base = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:4173/'
namespace = {'pef': 'http://www.daisy.org/ns/2008/pef'}
with TemporaryDirectory() as directory, sync_playwright() as playwright:
    path = Path(directory)
    fixture, scanned, legacy = path / 'book.pdf', path / 'scan.pdf', path / 'legacy.pdf'
    node(CREATE_FIXTURE, fixture, scanned, legacy)
    browser = playwright.chromium.launch(headless=True, **({'channel': 'msedge'} if os.name == 'nt' else {}))
    for entry in ['', 'word.html']:
        page = browser.new_page(viewport={'width': 340, 'height': 900})
        page.route('https://appsforoffice.microsoft.com/**', lambda route: route.fulfill(
            content_type='application/javascript', body="window.Office={onReady:()=>Promise.resolve({host:'Word'}),HostType:{Word:'Word'}};"
        ))
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.goto(base + entry)
        if not entry:
            page.wait_for_function('navigator.serviceWorker.controller !== null', timeout=60000)
            page.context.set_offline(True)
            page.reload()
        page.locator('#pdf-workspace > summary').click()
        button = page.locator('#pdf-language-toggle')
        button.click()
        expect(button).to_have_attribute('aria-expanded', 'true')
        picker = page.locator('#pdf-language')
        expect(picker).to_be_visible()
        picker.select_option('ml')
        picker.press('Enter')
        expect(button).to_contain_text('Malayalam')
        expect(picker).to_be_hidden()
        page.locator('#pdf-file').set_input_files(legacy)
        expect(page.locator('#pdf-source')).to_have_value('കേരളം')
        page.locator('#pdf-translate').click()
        expect(page.locator('#pdf-status')).to_contain_text('ready for page-by-page review', timeout=20000)
        button.press('Enter')
        picker.select_option('en')
        picker.press('Escape')
        expect(button).to_contain_text('UEB Grade 1')
        page.locator('#pdf-file').set_input_files(scanned)
        expect(page.locator('#pdf-status')).to_contain_text('no selectable text')
        expect(page.locator('#pdf-translate')).to_be_disabled()
        page.locator('#pdf-transcription > summary').click()
        page.locator('#pdf-transcript').fill('abc')
        expect(page.locator('#pdf-translate')).to_be_enabled()
        page.locator('#pdf-translate').click()
        expect(page.locator('#pdf-output')).to_have_value('⠁⠃⠉', timeout=20000)
        page.locator('#pdf-file').set_input_files(fixture)
        expect(page.locator('#pdf-source')).to_have_value('abc\ndef\nHello')
        expect(page.locator('#pdf-page-info')).to_contain_text('Artwork stays')
        page.locator('#pdf-translate').click()
        expect(page.locator('#pdf-status')).to_contain_text('ready for page-by-page review', timeout=20000)
        expect(page.locator('#pdf-output')).to_have_value('⠁⠃⠉\n⠙⠑⠋\n⠠⠓⠑⠇⠇⠕')
        page.locator('#pdf-next').click()
        expect(page.locator('#pdf-output')).to_have_value('')
        expect(page.locator('#pdf-page-info')).to_contain_text('stays as-is')
        page.locator('#pdf-next').click()
        expect(page.locator('#pdf-output')).to_have_value('⠛⠓⠊\n⠚⠅⠇')
        save_download(page, '#pdf-map', path / 'map.json')
        source = json.loads((path / 'map.json').read_text(encoding='utf-8'))
        assert source['imageOnlyPages'] == [2]
        assert [(r['source']['page'], r['source']['line']) for r in source['records']] == [(1, 1), (1, 2), (1, 3), (3, 1), (3, 2)]
        assert abs(source['records'][-1]['source']['angle']) > .5
        save_download(page, '#pdf-proof', path / 'proof.pdf')
        node(CHECK_PROOF, path / 'proof.pdf')
        page.locator('.pdf-emboss > summary').click()
        page.locator('#pdf-duplex').check()
        save_download(page, '#pdf-pef', path / 'book.pef')
        pef = ET.parse(path / 'book.pef')
        assert pef.find('.//pef:volume', namespace).attrib['duplex'] == 'true'
        assert len(pef.findall('.//pef:page', namespace)) == 3
        save_download(page, '#pdf-brf', path / 'book.brf')
        assert (path / 'book.brf').read_bytes() == b'ABC\r\nDEF\r\n,HELLO\f\fGHI\r\nJKL'
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        assert not errors, errors
        page.close()
    browser.close()
print('PDF import, line mapping, source-sized proof, and embosser exports passed on web and Word task pane.')
