import revathiMap from './legacy-malayalam/revathi.map?raw';

// Revathi glyph map from Swathanthra Malayalam Computing's GPL-3-or-later Payyans.
// Related ML font faces in the SCERT Reader use this encoding. ML1 and ML-TT use other encodings.
const revathiFaces = /^(?:[A-Z]{6}\+)?ML-(?:Revathi|Leela|Aathira|Chithira|Gauri|Indulekha|Pooram|Ambili|Chandrika|Gopika)(?:-|$)/i;
const rules = new Map(revathiMap.split(/\r?\n/).filter(line => line && !line.startsWith('#')).map(line => line.split('=')));
for (const [glyph, character] of Object.entries({ 'μ': 'ന്ദ', '⁄': 'ജ്ഞ', '◊': 'ണ്മ', '˛': '–', Cu: 'ഈ', Du: 'ഊ', Hm: 'ഓ', Hu: 'ഔ', sF: 'ഐ' })) {
  rules.set(glyph, character);
}
const leadingVowels = new Set(['െ', 'േ', 'ൈ']);
const followingConjuncts = new Set(['്യ', '്വ']);
const chillu = { 'ണ': 'ൺ', 'ന': 'ൻ', 'ര': 'ർ', 'ല': 'ൽ', 'ള': 'ൾ', 'ക': 'ൿ' };

export function decodePdfText(text, fontName) {
  if (/^(?:[A-Z]{6}\+)?Wingdings(?:[23])?$/i.test(fontName ?? '')) return '–';
  const cleaned = text.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/gu, '');
  if (!revathiFaces.test(fontName ?? '') || /[\u0d00-\u0d7f]/u.test(cleaned)) return cleaned;

  let result = '', vowel = '', conjunct = '';
  for (let index = 0; index < cleaned.length;) {
    const pair = cleaned.slice(index, index + 2);
    const key = pair.length === 2 && rules.has(pair) ? pair : cleaned[index];
    index += key.length;
    const letter = rules.get(key);
    if (letter === '') continue; // Discretionary hyphens in the legacy print font.
    if (leadingVowels.has(letter)) { vowel = letter; continue; }
    if (letter === '്ര') { conjunct = letter; continue; }
    if (!letter || !/^[\u0d05-\u0d3a]/u.test(letter)) {
      result += conjunct + vowel + (letter ?? key);
    } else {
      const following = rules.get(cleaned[index]);
      if (followingConjuncts.has(following)) { conjunct += following; index++; }
      result += letter + conjunct + vowel;
    }
    vowel = conjunct = '';
  }
  return (result + conjunct + vowel).replace(/([ണനരലളക])്\u200d/gu, (_, letter) => chillu[letter]).normalize('NFC');
}
