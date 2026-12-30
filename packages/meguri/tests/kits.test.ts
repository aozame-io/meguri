/** Kits in the editor: from the app and from a file, put on the page, renewed and removed. */
import { afterEach, expect, test } from 'bun:test';

import { flush, setupDom, waitFor } from '../../../tests/dom';
import { all, one } from '../../../tests/stage';
import { type Color, PageId, StyleId, sure } from '../../core/src/brands';
import { writeDiagram } from '../../core/src/file/open';
import { newDiagram, newPage, richOf, type Diagram } from '../../core/src/model';
import { thingId } from '../../core/tests/ids';
import { drawing, made } from '../../core/tests/stackSamples';
import { clear, click, open, press, said, thing, thingsOf } from './editorStage';

setupDom();
afterEach(clear);

const LIST = '[aria-label="Kits"]';
/** A drawing with one component, and a color that it goes by. */
const parts = (color: Color, words = 'Buy'): Diagram => {
  const { look } = made(thingId('look'), [80, 40]);
  const diagram = drawing([
    made(thingId('buy'), [80, 40], {
      parent: thingId('layer'),
      text: richOf(words),
      component: { name: 'Button' },
      look: { ...look, fill: color },
      styled: { fill: sure(StyleId, 'main') },
    }),
  ]);
  const [page = newPage('')] = diagram.pages;
  return {
    ...diagram,
    styles: { colors: [{ id: sure(StyleId, 'main'), name: 'Main', color }], texts: [] },
    pages: [{ ...page, id: sure(PageId, 'parts') }],
  };
};
const fills = (diagram: Diagram): (string | undefined)[] =>
  thingsOf(diagram).flatMap((each) => (each.kind === 'layer' ? [] : [each.look.fill]));
const choose = async (text: string, name: string): Promise<void> => {
  const field = one(`${LIST} input`);
  const files = [new File([text], name)];
  Object.defineProperty(field, 'files', { value: files, configurable: true });
  field.dispatchEvent(new Event('change', { bubbles: true }));
  await flush();
};

test('a component of the app comes with its kit, and follows the next version when asked to', async () => {
  const kits = (color: Color) => [{ id: 'team', name: 'Team', diagram: parts(color) }];
  const editor = await open({ defaultDiagram: newDiagram(), kits: kits('#ff0000') });
  expect(all('[aria-label="Remove the kit “Team”"]')).toHaveLength(0);
  one(`${LIST} li button[title="Button"]`).click();
  await flush();
  expect(editor.edits()).toBe(1);
  expect(editor.now().kits).toMatchObject([{ id: 'team', name: 'Team' }]);
  expect(said()).toContain('Copy of “Button”');
  const panel = one('section[aria-label="Component"]').textContent;
  expect(panel).toContain('From the kit “Team”');
  expect(panel).not.toContain('Show the component');
  const saved = editor.now();
  clear();
  const later = await open({ defaultDiagram: saved, kits: kits('#0000ff') });
  await click('Update “Team”');
  expect(fills(later.now())).toEqual(['#0000ff']);
  expect(all('[aria-label="Update “Team”"]')).toHaveLength(0);
  await click('Remove the kit “Team”');
  expect(later.now().kits).toBeUndefined();
  expect(thingsOf(later.now())).toMatchObject([{ copyOf: undefined }]);
});
test('styles of a kit can be taken without its components, and chosen for a shape', async () => {
  const editor = await open({
    defaultDiagram: drawing([made(thingId('a'), [80, 40], { parent: thingId('layer') })]),
    kits: [{ id: 'team', name: 'Team', diagram: parts('#ff0000') }],
  });
  await click('Use the styles of “Team”');
  await press(thing('a'), 40, 20);
  const choice = all('aside select').find((el) => el.textContent.includes('Main (Team)'));
  if (!(choice instanceof HTMLSelectElement)) throw new TypeError('no choice');
  choice.value = 'team/main';
  choice.dispatchEvent(new Event('change', { bubbles: true }));
  await flush();
  expect(fills(editor.now())).toEqual(['#ff0000']);
});
test('a file is opened as a kit, and the same drawing again is its next version', async () => {
  const editor = await open({ defaultDiagram: newDiagram() });
  await choose(writeDiagram(parts('#ff0000')), 'parts.megu');
  await waitFor(() => all(`${LIST} li button`).length === 1);
  one(`${LIST} li button`).click();
  await flush();
  await choose(writeDiagram(parts('#0000ff', 'Add')), 'parts (1).megu');
  await waitFor(() => fills(editor.now())[0] === '#0000ff');
  expect(editor.now().kits?.map(({ name }) => name)).toEqual(['parts']);
  await choose(writeDiagram(newDiagram()), 'empty.megu');
  await waitFor(() => all('[role="alert"]').length === 1);
  expect(one('[role="alert"]').textContent).toContain('no components and no styles');
  await choose('nothing', 'x.megu');
  await waitFor(() => one('[role="alert"]').textContent.includes('could not be opened'));
  expect(editor.now().kits).toHaveLength(1);
});
