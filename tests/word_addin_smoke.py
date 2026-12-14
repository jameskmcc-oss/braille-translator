"""Real browser + real translator, with an explicit Office.js host test double."""
import json
import os
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

base = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:4173/'
office_script = '''
window.wordFixture = { text: 'abc 123', writes: [], location: 0, commands: {}, completed: 0 };
window.Office = {
  HostType: { Word: 'Word' }, onReady: async callback => {
    const info = {host: 'Word'};
    callback?.(info);
    return info;
  },
  actions: { associate: (name, handler) => { wordFixture.commands[name] = handler; } },
  AsyncResultStatus: { Succeeded: 'succeeded' },
  EventType: { DialogEventReceived: 'event', DialogMessageReceived: 'message' },
  context: {
    contentLanguage: 'en-US', requirements: { isSetSupported: () => true },
    ui: { displayDialogAsync(url, options, callback) {
      wordFixture.error = new URLSearchParams(new URL(url).hash.slice(1)).get('error');
      callback({ status: 'succeeded', value: { addEventHandler(type, handler) {
        if (type === 'event') queueMicrotask(handler);
      } } });
    } }
  }
};
window.Word = { InsertLocation: {end:'End',replace:'Replace'}, run: async callback => {
  const getSelection = () => ({get text(){return wordFixture.text;}, location: wordFixture.location, load() {},
    getOoxml() {
      const lang = wordFixture.proofing ? `<w:lang w:val="${wordFixture.proofing}" w:bidi="${wordFixture.proofing}"/>` : '';
      const defaults = wordFixture.defaultProofing ? `<w:styles><w:docDefaults><w:rPrDefault><w:rPr><w:lang w:bidi="${wordFixture.defaultProofing}"/></w:rPr></w:rPrDefault></w:docDefaults></w:styles>` : '';
      const text = wordFixture.text.replaceAll('&', '&amp;').replaceAll('<', '&lt;');
      return { value: `<package xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">${defaults}<w:document><w:body><w:p><w:r><w:rPr>${lang}</w:rPr><w:t>${text}</w:t></w:r></w:p></w:body></w:document></package>` };
    },
    compareLocationWith(other) {
      return { value: this.location === other.location ? 'Equal' : 'Before' };
    },
    insertText(text, location) {
    const inserted = {text,location,font:{}};
    wordFixture.writes.push(inserted);
    wordFixture.text = location === 'Replace' ? text : wordFixture.text + text;
    return inserted;
  }});
  return callback({document:{getSelection},sync:async()=>{}});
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
    page.goto(base.rstrip('/') + '/word-addin/commands.html')
    page.wait_for_function('!!wordFixture.commands.translateSelection')
    def run_context_command(source, proofing=None, editing='en-US', default_proofing=None, move_selection=False):
        return page.evaluate('''async ([source, proofing, editing, defaultProofing, moveSelection]) => {
          Object.assign(wordFixture, { text: source, proofing, defaultProofing, writes: [], error: null, completed: 0 });
          Office.context.contentLanguage = editing;
          const command = wordFixture.commands.translateSelection({ completed() { wordFixture.completed++; } });
          if (moveSelection) {
            await new Promise(resolve => setTimeout(resolve, 0));
            wordFixture.location++;
          }
          await command;
          const { writes, text, completed, error } = wordFixture;
          return { writes, text, completed, error };
        }''', [source, proofing, editing, default_proofing, move_selection])

    for lang, source, proofing, editing, default in [
        ('en', 'abc 123', 'en-GB', 'en-US', None),
        ('ta', '\u0bb5\u0ba3\u0b95\u0bcd\u0b95\u0bae\u0bcd', None, 'en-US', None),
        ('mr', '\u0933\u0943', 'mr-IN', 'hi-IN', 'hi-IN'),
        ('hi', '\u0928\u092e\u0938\u094d\u0924\u0947', None, 'hi-IN', None),
        ('as', '\u09a8\u09ae\u09b8\u09cd\u0995\u09be\u09f0', None, 'en-US', 'as-IN'),
    ]:
        expected = page.evaluate('''([text, language]) => new Promise(resolve => {
          const worker = new Worker('../translator-worker.js');
          worker.onmessage = ({data}) => { worker.terminate(); resolve(data.result.braille); };
          worker.postMessage({ id: 1, request: { text, language } });
        })''', [source, lang])
        result = run_context_command(source, proofing, editing, default)
        assert result == {'writes': [{'text': '\r' + expected, 'location': 'End', 'font': {'name': 'Segoe UI Symbol'}}],
                          'text': source + '\r' + expected, 'completed': 1, 'error': None}, result
    for source, proofing, move, message in [
        ('bonjour', 'fr-FR', False, 'cannot translate'),
        ('\u0928\u092e\u0938\u094d\u0924\u0947', None, False, 'proofing language'),
        ('abc', 'en-US', True, 'selection changed'),
        ('', None, False, 'Select text'),
    ]:
        result = run_context_command(source, proofing, move_selection=move)
        assert result['writes'] == [] and result['completed'] == 1 and message in result['error'], result
    assert not errors, errors
    # The task pane fails clearly outside Word.
    other = browser.new_page()
    other.route('https://appsforoffice.microsoft.com/**',lambda route:route.fulfill(content_type='application/javascript',body='window.Office={onReady:async()=>({host:null}),HostType:{Word:"Word"}};'))
    other.goto(base.rstrip('/') + '/word.html')
    other.wait_for_function("document.querySelector('#status').classList.contains('error')")
    assert other.locator('#read').is_disabled()
    print(json.dumps({'word_addin_browser':'passed','host':'Office.js test double','context_menu':'English/Tamil/Marathi/Hindi/Assamese passed','append_preserves_source':True,'explicit_replace':'Hindi/Tamil passed','changed_selection_guard':True,'empty_selection_guard':True,'non_word_host_guard':True,'page_errors':errors}))
    browser.close()
