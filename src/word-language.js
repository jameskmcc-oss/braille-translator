const wordNamespace = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const nonLatin = /[^\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}]/u;

function wordChild(parent, name) {
  return Array.from(parent?.children ?? []).find(node => node.namespaceURI === wordNamespace && node.localName === name);
}

function proofingLanguages(markup, complexScript) {
  const xml = new DOMParser().parseFromString(markup, 'application/xml');
  const body = xml.getElementsByTagNameNS(wordNamespace, 'body')[0];
  const matchesText = complexScript ? nonLatin : /\p{Script=Latin}/u;
  const attributes = complexScript ? ['bidi', 'val'] : ['val'];
  const readTags = lang => attributes.map(name => lang?.getAttributeNS(wordNamespace, name))
    .filter(tag => tag && !['und', 'zxx'].includes(tag.toLowerCase()));
  const tags = new Set();
  for (const run of body?.getElementsByTagNameNS(wordNamespace, 'r') ?? []) {
    const text = Array.from(run.getElementsByTagNameNS(wordNamespace, 't'), node => node.textContent).join('');
    if (!matchesText.test(text)) continue;
    const lang = wordChild(wordChild(run, 'rPr'), 'lang');
    for (const tag of readTags(lang)) tags.add(tag);
  }
  const defaults = xml.getElementsByTagNameNS(wordNamespace, 'docDefaults')[0];
  const properties = wordChild(wordChild(defaults, 'rPrDefault'), 'rPr');
  return { tags: [...tags], defaults: readTags(wordChild(properties, 'lang')) };
}

function localeParts(locale = '') {
  const [language, ...parts] = locale.toLowerCase().replaceAll('_', '-').split('-');
  return { language, script: parts.find(part => /^[a-z]{4}$/.test(part)) };
}

export function wordLanguage(text, markup, editingLanguage, scripts) {
  const characters = Array.from(text).filter(character => nonLatin.test(character));
  const candidates = Object.keys(scripts).filter(id => {
    if (!characters.length) return id === 'en';
    const range = scripts[id];
    return range && characters.every(character => {
      const code = character.codePointAt(0);
      return code >= range[0] && code <= range[1];
    });
  });
  if (!candidates.length) throw new Error('The selection contains mixed scripts or a script this add-in cannot translate. Select one supported language.');

  const { tags, defaults } = proofingLanguages(markup, characters.length > 0);
  const usable = tag => {
    const { language, script } = localeParts(tag);
    return candidates.find(id => {
      const target = localeParts(id);
      return target.language === language && (!script || !target.script || target.script === script);
    });
  };
  const primary = tags.length ? tags : defaults;
  const explicit = [...new Set(primary.map(usable).filter(Boolean))];
  if (explicit.length === 1 && (characters.length || primary.every(usable))) return explicit[0];
  if (explicit.length > 1) throw new Error('The selection has more than one proofing language. Select one language at a time.');

  const editing = usable(editingLanguage);
  if (characters.length) {
    if (editing) return editing;
    if (candidates.length === 1 && candidates[0] !== 'ur') return candidates[0];
    throw new Error('Choose the proofing language for the selected text in Word, or choose a Braille language from the Home tab.');
  }

  if (!primary.length && (editing || !editingLanguage || !/\p{Script=Latin}/u.test(text))) return 'en';
  throw new Error('The selection is tagged with a language this add-in cannot translate. Check its proofing language in Word.');
}
