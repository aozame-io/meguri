/** A table hears the keys as soon as it is seen. */
import { afterEach, expect, test } from 'bun:test';

import { flush, setupDom, waitFor } from '../../../tests/dom';
import { all, one } from '../../../tests/stage';
import { readDiagram } from '../../core/src/file/open';
import { clear, open } from './editorStage';

setupDom();
afterEach(clear);

const FIELD = '[data-writer="cell"] textarea';
test('hears a key from the moment on that it is there', async () => {
  const heard: string[] = [];
  const watcher = new MutationObserver(() => {
    if (heard.length > 0 || all(FIELD).length === 0) return;
    const press = new KeyboardEvent('keydown', { key: 'End', bubbles: true, cancelable: true });
    one(FIELD).dispatchEvent(press);
    heard.push(press.defaultPrevented ? 'heard' : 'lost');
  });
  watcher.observe(document.body, { childList: true, subtree: true });
  await open({ defaultDiagram: await readDiagram('name,cost\r\ntea,3\r\n', { name: 'a.csv' }) });
  await waitFor(() => heard.length > 0);
  watcher.disconnect();
  await flush();
  expect(heard).toEqual(['heard']);
  expect(one(FIELD).getAttribute('aria-label')).toStartWith('B1');
});
