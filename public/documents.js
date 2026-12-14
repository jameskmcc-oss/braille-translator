(function(root) {
  const MAX_DOCUMENT = 1000000;
  function recordsFrom(request) {
    let records;
    if (Array.isArray(request.records)) {
      if (!request.records.length || request.records.length > 50000) throw new Error('A document must contain between 1 and 50,000 records.');
      records = request.records.map(record => {
        if (!record || typeof record !== 'object' || Array.isArray(record) || typeof record.text !== 'string') throw new Error('Each document record must contain a text string.');
        return structuredClone(record);
      });
    } else {
      if (typeof request.text !== 'string') throw new Error('Enter text or provide document records.');
      if (request.text.length > MAX_DOCUMENT) throw new Error('Use at most 1,000,000 characters per document.');
      const normalized=request.text.replace(/\r\n?/g,'\n');
      let count=1;for(const char of normalized)if(char==='\n'&&++count>50000)throw new Error('A document may contain at most 50,000 paragraphs.');
      records = normalized.split('\n').map((text,index) => ({id:String(index+1),text}));
    }
    if (records.reduce((sum,record) => sum+record.text.length,0) > MAX_DOCUMENT) throw new Error('Use at most 1,000,000 characters per document.');
    if (records.some(record => record.text.length > 20000)) throw new Error('A paragraph or verse exceeds 20,000 characters. Divide it at an appropriate paragraph boundary before translating.');
    if (!records.some(record => record.text.trim())) throw new Error('The document contains no text to translate.');
    const ids = records.filter(record => record.id !== undefined).map(record => String(record.id));
    if (new Set(ids).size !== ids.length) throw new Error('Document record IDs must be unique.');
    return records;
  }
  async function translateDocument(core, engine, request, {progress = () => {}, yieldControl = () => Promise.resolve(), isCancelled = () => false} = {}) {
    const records = recordsFrom(request);
    const result = [];
    let metadata;
    for (let i=0;i<records.length;i++) {
      if (isCancelled()) throw new Error('Translation cancelled.');
      const record = records[i];
      let translated;
      try {
        translated = record.text.trim() ? core.translate(engine,{...request,text:record.text}) : {braille:record.text,output:record.text,language:request.language || 'en'};
      } catch (error) {
        if (Number.isInteger(record.page) && Number.isInteger(record.line) && record.id === `pdf-${record.page}-${record.line}`) {
          throw new Error(`PDF page ${record.page}, line ${record.line}. ${error.message}`);
        }
        throw error;
      }
      if (record.text.trim()) metadata = translated;
      result.push({source:record,translation:translated});
      progress({done:i+1,total:records.length});
      if (i % 20 === 0) await yieldControl();
    }
    const output = result.map(record => record.translation.output ?? record.translation.braille).join('\n');
    return {...metadata,output,braille:request.direction === 'backward' ? null : output,records:result,schema:'braille-translator/document@1'};
  }
  const api = {recordsFrom,translateDocument,MAX_DOCUMENT};
  if (typeof module === 'object') module.exports = api;
  else root.BrailleDocuments = api;
})(typeof self !== 'undefined' ? self : globalThis);
