"""Real browser + real translator, with an explicit Office.js host test double."""
import json
import os
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

base = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:4173/'
office_script = '''
window.wordFixture = { text: 'abc 123', writes: [] };
window.Office = {
  HostType: { Word: 'Word' }, onReady: async () => ({host: 'Word'}),
  context: { requirements: { isSetSupported: () => true } }
};
window.Word = { InsertLocation: {end:'End',replace:'Replace'}, run: async callback => {
  const range = {get text(){return wordFixture.text;}, load() {}, insertText(text, location) {
    const inserted = {text,location,font:{}};
    wordFixture.writes.push(inserted);
    wordFixture.text = location === 'Replace' ? text : wordFixture.text + text;
    return inserted;
  }};
  return callback({document:{getSelection:()=>range},sync:async()=>{}});
}};
'''
with sync_playwright() as p:
    browser = p.chromium.launch(headless=True, **({'channel':'msedge'} if os.name == 'nt' else {}))
    page = browser.new_page(viewport={'width':360,'height':1000})
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.route('https://appsforoffice.microsoft.com/**', lambda route: route.fulfill(content_type='application/javascript',body=office_script))
    page.goto(base.rstrip('/') + '/word.html')
    page.locator('#read').click()
    assert page.locator('#source').input_value() == 'abc 123'
    page.locator('#translate').click()
    page.wait_for_function("document.querySelector('#output').value.length > 0")
    assert page.locator('#output').input_value() == '⠁⠃⠉ ⠼⠁⠃⠉'
    assert page.locator('#replace').is_disabled()
    page.locator('#insert').click()
    page.wait_for_function('wordFixture.writes.length === 1')
    assert page.evaluate('wordFixture.text') == 'abc 123\r⠁⠃⠉ ⠼⠁⠃⠉'
    assert page.locator('#insert').is_disabled()
    for lang, text in [('hi','नमस्ते'),('ta','வணக்கம்')]:
        page.evaluate('(text) => {wordFixture.text = text;}', text)
        page.locator('#read').click()
        page.locator('#language').select_option(lang)
        page.locator('#translate').click()
        page.wait_for_function("document.querySelector('#output').value.length > 0")
        expected = page.locator('#output').input_value()
        page.locator('details:has(#replace-consent) > summary').click() if not page.locator('#replace-consent').is_visible() else None
        page.locator('#replace-consent').check()
        page.locator('#replace').click()
        page.wait_for_function("document.querySelector('#source').value === ''")
        assert page.evaluate('wordFixture.text') == expected
        assert page.evaluate('wordFixture.writes.at(-1).location') == 'Replace'
    page.evaluate("wordFixture.text = 'abc'")
    page.locator('#language').select_option('en')
    page.locator('#read').click()
    page.locator('#translate').click()
    page.wait_for_function("document.querySelector('#output').value.length > 0")
    count = page.evaluate('wordFixture.writes.length')
    page.evaluate("wordFixture.text = 'changed'")
    page.locator('#insert').click()
    page.wait_for_function("document.querySelector('#status').classList.contains('error')")
    assert 'selection changed' in page.locator('#status').inner_text()
    assert page.evaluate('wordFixture.writes.length') == count
    page.evaluate("wordFixture.text = ''")
    page.locator('#read').click()
    page.wait_for_function("document.querySelector('#status').textContent.includes('Select the source')")
    assert page.locator('#insert').is_disabled()
    page.evaluate("wordFixture.text = 'Hello world'")
    page.locator('#read').click()
    page.locator('#translate').click()
    page.wait_for_function("document.querySelector('#output').value.length > 0")
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    Path('test-results').mkdir(exist_ok=True)
    page.screenshot(path='test-results/word-addin.png',full_page=True)
    assert not errors, errors
    # The task pane fails clearly outside Word.
    other = browser.new_page()
    other.route('https://appsforoffice.microsoft.com/**',lambda route:route.fulfill(content_type='application/javascript',body='window.Office={onReady:async()=>({host:null}),HostType:{Word:"Word"}};'))
    other.goto(base.rstrip('/') + '/word.html')
    other.wait_for_function("document.querySelector('#status').classList.contains('error')")
    assert other.locator('#read').is_disabled()
    print(json.dumps({'word_addin_browser':'passed','host':'Office.js test double','append_preserves_source':True,'explicit_replace':'Hindi/Tamil passed','changed_selection_guard':True,'empty_selection_guard':True,'non_word_host_guard':True,'page_errors':errors}))
    browser.close()
