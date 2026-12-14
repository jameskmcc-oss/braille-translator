(function (root) {
  const languages = [
    ['en', 'English · UEB Grade 1', 'en-ueb-g1.ctb', 'Hello world'],
    ['hi', 'Hindi', 'hi-in-g1.utb', 'नमस्ते'],
    ['ta', 'Tamil', 'ta-ta-g1.ctb', 'வணக்கம்'],
    ['te', 'Telugu', 'te-in-g1.utb', 'నమస్కారం'],
    ['kn', 'Kannada', 'kn.tbl', 'ನಮಸ್ಕಾರ'],
    ['ml', 'Malayalam', 'ml-in-g1.utb', 'നമസ്കാരം'],
    ['bn', 'Bengali', 'bn.tbl', 'নমস্কার'],
    ['gu', 'Gujarati', 'gu-in-g1.utb', 'નમસ્તે'],
    ['mr', 'Marathi', 'mr-in-g1.utb', 'नमस्कार'],
    ['pa', 'Punjabi · Gurmukhi', 'pa.tbl', 'ਸਤਿ'],
    ['or', 'Odia', 'or-in-g1.utb', 'ନମସ୍କାର'],
    ['as', 'Assamese', 'as-in-g1.utb', 'নমস্কাৰ'],
    ['sa', 'Sanskrit', 'sa-in-g1.utb', 'नमस्ते'],
    ['en-g2', 'English · UEB Grade 2 (experimental)', 'en-ueb-g2.ctb', 'the world'],
    ['ur', 'Urdu · Pakistan Grade 1 (experimental)', 'ur-pk-g1.utb', 'سلام'],
    ['ne', 'Nepali (experimental)', 'ne.ctb', 'नमस्ते'],
    ['kok', 'Konkani · Devanagari (experimental)', 'kok.ctb', 'नमस्कार'],
    ['ks-Deva', 'Kashmiri · Devanagari (experimental)', 'ks-in-g1.utb', 'नमस्कार'],
    ['sd-Deva', 'Sindhi · Devanagari (experimental)', 'si-in-g1.utb', 'अ'],
    ['mni-Beng', 'Manipuri · Bengali script (experimental)', 'mn-in-g1.utb', 'ক']
  ].map(([id, name, table, sample]) => ({ id, name, table, sample, validation: 'pending', grade: id === 'en-g2' ? 2 : 1 }));

  const scripts = { en: null, 'en-g2': null, hi: [0x900,0x97f], ta: [0xb80,0xbff], te: [0xc00,0xc7f], kn: [0xc80,0xcff], ml: [0xd00,0xd7f], bn: [0x980,0x9ff], gu: [0xa80,0xaff], mr: [0x900,0x97f], pa: [0xa00,0xa7f], or: [0xb00,0xb7f], as: [0x980,0x9ff], sa: [0x900,0x97f], ur: [0x600,0x6ff], ne:[0x900,0x97f], kok:[0x900,0x97f], 'ks-Deva':[0x900,0x97f], 'sd-Deva':[0x900,0x97f], 'mni-Beng':[0x980,0x9ff] };

  function translate(engine, { text, language = 'en', direction = 'forward', sixDotComputer = false } = {}) {
    const lang = languages.find(x => x.id === language);
    if (!lang) throw new Error('Choose a supported language.');
    if (!['forward','backward'].includes(direction)) throw new Error('Choose forward or backward translation.');
    if (typeof text !== 'string' || !text.trim()) throw new Error('Enter some text to translate.');
    if (text.length > 20000) throw new Error('Use at most 20,000 characters per translation.');
    if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/u.test(text)) throw new Error('Remove control characters from the input.');
    const normalized = text.normalize('NFC').replace(/\r\n?/g, '\n');
    if (direction === 'backward' && /[^\u2800-\u28ff \t\n]/u.test(normalized)) throw new Error('Back-translation accepts Unicode Braille and whitespace only.');
    for (const char of direction === 'forward' ? normalized : '') {
      const cp = char.codePointAt(0), range = scripts[language];
      const common = /^[\x20-\x7e\t\n\u00a0\u00a9\u2018-\u201d\u2013\u2014\u2022\u2026]$/u.test(char);
      if (!common && !(range && cp >= range[0] && cp <= range[1])) {
        throw new Error('Unsupported character or script. Remove emoji and choose the language matching your text.');
      }
    }
    // The Malayalam table uses en-in-g1 computer notation. Its default at sign uses dot 7.
    const sixDotRules = sixDotComputer && language === 'ml' && direction === 'forward' ? ',tables/en-us-compbrl.uti' : '';
    const tables = `tables/unicode.dis,tables/${lang.table}${sixDotRules}`;
    const output = normalized.split('\n').map(line => {
      if (!line.trim()) return line;
      // Display tables in current Liblouis emit U+2800 for a blank cell.
      // Keep the app's established ASCII-space representation for wrapping,
      // text/Word interoperability and stable document round trips.
      let result = direction === 'backward' ? engine.backTranslateString(tables,line) : engine.translateString(tables, line);
      if (typeof result !== 'string') throw new Error(`Translation failed for ${lang.name}.`);
      if (direction === 'forward') result = result.replaceAll('\u2800', ' ');
      if (direction === 'forward' && /[^\u2800-\u28ff\t ]/u.test(result)) {
        throw new Error('This text contains characters the selected table cannot translate. Remove emoji or choose the matching language.');
      }
      return result;
    }).join('\n');
    return { braille: direction === 'forward' ? output : null, output, direction, language, table: lang.table,
      ...(sixDotRules && { computerBraille: 'six-dot' }), engine: engine.version(), validation:lang.validation,
      warnings: ['Rules require review by a qualified Braille reader. Unicode output is not an embosser-ready layout.'] };
  }
  const api = { languages, scripts, translate };
  if (typeof module === 'object') module.exports = api;
  else root.BrailleCore = api;
})(typeof self !== 'undefined' ? self : globalThis);
