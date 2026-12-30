/** What a page does when it opens, tried from the panel. */
import { afterEach, expect, test } from 'bun:test';

import { flush, setupDom, waitFor } from '../../../tests/dom';
import { all, one } from '../../../tests/stage';
import { readDrawio } from '../../core/src/file/read';
import type { Opening } from '../../core/src/opening';
import { cells, fileOf } from '../../core/tests/samples';
import { clear, click, open, type Opened } from './editorStage';

setupDom();
afterEach(clear);

const HIDES = `data:action/json,${JSON.stringify({ actions: [{ hide: { cells: ['a'] } }] })}`;

async function openHiding(): Promise<Opened> {
  const drawn = await readDrawio(
    fileOf(
      cells(
        '<mxCell id="a" value="A" style="html=1;" vertex="1" parent="1"><mxGeometry width="100" height="60" as="geometry"/></mxCell>',
      ),
    ),
  );
  const opening: Opening = { link: HIDES, once: true };
  const pages = drawn.pages.map((page) => ({ ...page, opening }));
  return open({ defaultDiagram: { ...drawn, pages } });
}

test('the steps are tried in the window for presenting, and the drawing stays as it is', async () => {
  const editor = await openHiding();
  const was = editor.now();
  await click('Try it');
  await waitFor(() => all('dialog [role="application"]').length === 1);
  await flush();
  expect(one('dialog').querySelector('[data-thing="a"]')).toBeNull();
  expect(all('[data-thing="a"]')).toHaveLength(1);
  expect(editor.now()).toEqual(was);
});

test('a second change before the first is drawn keeps both', async () => {
  const editor = await openHiding();
  const boxes = all('section[aria-label="When the page opens"] input[type="checkbox"]');
  boxes.slice(-2).forEach((box) => {
    box.click();
  });
  await flush();
  expect(editor.now().pages[0]?.opening).toMatchObject({ once: undefined, off: true });
});
