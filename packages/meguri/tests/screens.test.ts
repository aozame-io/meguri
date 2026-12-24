/** Real screens in the editor: what the prop `screens` makes for the data of a shape. */
import { afterEach, expect, test } from 'bun:test';

import { flush, setupDom } from '../../../tests/dom';
import { all, one } from '../../../tests/stage';
import { readDiagram, writeDiagram } from '../../core/src/file/open';
import { readDrawio } from '../../core/src/file/read';
import type { Diagram } from '../../core/src/model';
import { BOX, cells, fileOf } from '../../core/tests/samples';
import { canvas, clear, open, press, thing } from './editorStage';

setupDom();
afterEach(clear);

const withScreen = (): Promise<Diagram> =>
  readDrawio(
    fileOf(
      cells(
        `<UserObject id="a" label="One" screen="sign-in"><mxCell style="html=1;" vertex="1" parent="1"><mxGeometry ${BOX} as="geometry"/></mxCell></UserObject>`,
      ),
    ),
  );
const screens = (name: string): HTMLElement => {
  const made = document.createElement('p');
  made.textContent = `screen ${name}`;
  return made;
};

test.each(['json', 'drawio'] as const)(
  'a saved file (%p) shows the screen of its data',
  async (format) => {
    const diagram = await readDiagram(writeDiagram({ ...(await withScreen()), format }));
    await open({ diagram, screens });
    expect(all('.meguri-screen').map((place) => place.textContent)).toEqual(['screen sign-in']);
  },
);
test('a double click goes into the screen, and types no text', async () => {
  await open({ diagram: await withScreen(), screens });
  await press(thing('a'), 60, 60);
  canvas().dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
  await flush();
  expect(one('.meguri-screen').inert).toBe(false);
  expect(all('[role="application"] textarea')).toEqual([]);
});
test('without the prop there is no screen, and the shape is as usual', async () => {
  await open({ diagram: await withScreen() });
  expect(thing('a').textContent).toContain('One');
  expect(all('.meguri-screens')).toEqual([]);
});
