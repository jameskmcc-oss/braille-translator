import { createTranslator } from './translator';
import { createWordHost } from './word-host';
import { wordLanguage } from './word-language';

const errorMessage = new URLSearchParams(location.hash.slice(1)).get('error');

if (errorMessage) {
  document.getElementById('error').hidden = false;
  document.getElementById('message').textContent = errorMessage;
  Office.onReady(() => {
    const close = document.getElementById('close');
    close.hidden = false;
    close.onclick = () => Office.context.ui.messageParent('close');
  });
} else {
  const host = createWordHost();
  const translate = createTranslator({
    workerFactory: () => new Worker(new URL('../translator-worker.js', document.baseURI))
  });
  Office.onReady(() => Office.actions.associate('translateSelection', translateSelection));

  async function translateSelection(event) {
    try {
      await host.ready();
      await host.translateSelection(async (text, markup, editingLanguage) => {
        await import(/* @vite-ignore */ new URL('../core.js', document.baseURI).href);
        return translate({ text, language: wordLanguage(text, markup, editingLanguage, window.BrailleCore.scripts) });
      });
    } catch (error) {
      await showError(error.message || 'Word could not translate this selection.');
    } finally {
      event.completed();
    }
  }
}

function showError(message) {
  const url = new URL(location.href);
  url.hash = new URLSearchParams({ error: message }).toString();
  return new Promise(resolve => {
    const ui = Office.context.ui;
    if (!ui?.displayDialogAsync) {
      console.error(message);
      resolve();
      return;
    }
    ui.displayDialogAsync(url.href, { height: 25, width: 35 }, result => {
      if (result.status !== Office.AsyncResultStatus.Succeeded) {
        console.error(message);
        resolve();
        return;
      }
      const dialog = result.value;
      dialog.addEventHandler(Office.EventType.DialogEventReceived, resolve);
      dialog.addEventHandler(Office.EventType.DialogMessageReceived, () => {
        dialog.close();
        resolve();
      });
    });
  });
}
