/** The part of the panel for a link that does something in the drawing: its steps are added, changed, moved and taken away. */
import { afterEach, describe, expect, test } from 'bun:test';

import { flush, setupDom } from '../../../tests/dom';
import { all, one } from '../../../tests/stage';
import { stepsOf, type Step } from '../../core/src/file/actions';
import { readDrawio } from '../../core/src/file/read';
import { cells, fileOf } from '../../core/tests/samples';
import { aimOf, kindOf, STEP_KINDS, stepOf, withAim } from '../src/actionSteps';
import { clear, click, open, press, shape, thing, type Opened } from './editorStage';

setupDom();
afterEach(clear);

const linkOf = (...actions: readonly unknown[]): string =>
  `data:action/json,${JSON.stringify({ title: 'Go', actions })}`;
const cell = (id: string, x: number, more: string): string =>
  `<object id="${id}" label="Shape ${id}" ${more}><mxCell style="html=1;" vertex="1" parent="1"><mxGeometry x="${String(x)}" y="0" width="100" height="60" as="geometry"/></mxCell></object>`;
const start = async (link = ''): Promise<Opened> => {
  const text = link.replaceAll('"', '&quot;');
  const opened = await open({
    defaultDiagram: await readDrawio(
      fileOf(cells(cell('a', 0, link === '' ? '' : `link="${text}"`) + cell('b', 200, 'tags="x"'))),
    ),
  });
  await press(thing('a'), 50, 30);
  return opened;
};
const linkIn = (opened: Opened): string | undefined => shape(opened.now(), 'a').link;
const steps = (opened: Opened): readonly Step[] | undefined => stepsOf(linkIn(opened) ?? '');

type Field = HTMLInputElement | HTMLSelectElement;
const fieldOf = (label: string, at = 0): Field => {
  const rows = all('section[aria-label="Link and data"] label');
  const row = rows.filter(({ textContent }) => textContent.startsWith(label)).at(at);
  const found = row?.querySelector<Field>('input, select');
  if (found === undefined || found === null) throw new Error(`no field ${label}`);
  return found;
};
const change = async (label: string, value: string, at = 0): Promise<void> => {
  const field = fieldOf(label, at);
  field.value = value;
  field.dispatchEvent(new Event('input', { bubbles: true }));
  field.dispatchEvent(new Event('change', { bubbles: true }));
  await flush();
};
const listed = (): number => all('ol[aria-label="What the link does"] > li').length;

describe('the steps', () => {
  test('begin with one that makes all stand out', async () => {
    const editor = await start();
    expect(listed()).toBe(0);
    await change('Link to', 'acts');
    expect(listed()).toBe(1);
    expect(steps(editor)).toEqual([
      { highlight: { cells: ['*'], color: '#00ff00', duration: 1000 } },
    ]);
    await click('Open the link');
    expect(one('[data-part="glow"]').getAttribute('stroke')).toBe('#00ff00');
  });
  test('go on with what a tag toggles', async () => {
    const editor = await start(linkOf());
    await change('Link to', 'address');
    await change('Link to', 'data:action/json,{"actions":[{"toggle":{"tags":["x"]}}]}');
    expect(listed()).toBe(0);
    await change('Link to', 'acts');
    expect(listed()).toBe(2);
    expect(steps(editor)?.map(kindOf)).toEqual(['toggle', 'highlight']);
  });
  test('are for a thing by its name, for a tag or for all', async () => {
    const editor = await start(linkOf({ hide: { cells: ['b'] } }));
    const names = [...fieldOf('For').querySelectorAll('option')].map(
      (option) => option.textContent,
    );
    expect(names).toEqual(['Everything', 'All with “x”', 'Shape a', 'Shape b']);
    expect(fieldOf('For').value).toBe('cells b');
    await change('For', 'tags x');
    expect(steps(editor)).toEqual([{ hide: { tags: ['x'] } }]);
    await change('For', 'cells *');
    expect(steps(editor)).toEqual([{ hide: { cells: ['*'] } }]);
  });
  test('keep what they are for when they do something else', async () => {
    const editor = await start(linkOf({ hide: { cells: ['b'] } }));
    await change('Step 1', 'fadeOut');
    await change('How long', '250');
    expect(steps(editor)).toEqual([{ fadeOut: { cells: ['b'], delay: 250 } }]);
    await change('Step 1', 'opacity');
    await change('Opacity', '40');
    expect(steps(editor)).toEqual([{ opacity: { cells: ['b'], value: 0.4 } }]);
    await change('Step 1', 'style');
    await change('What changes', 'strokeColor');
    await change('New value', '#123456');
    expect(steps(editor)).toEqual([
      { style: { cells: ['b'], key: 'strokeColor', value: '#123456' } },
    ]);
    await change('Step 1', 'next');
    expect(steps(editor)).toEqual([{ page: 'next' }]);
  });
  test('are added, moved, begun together and deleted', async () => {
    const editor = await start(linkOf({ hide: { cells: ['b'] } }));
    await click('Add a step');
    await change('Step 2', 'wait');
    await change('How long', '900');
    expect(steps(editor)?.[1]).toEqual({ wait: 900 });
    await click('Add a step');
    const box = fieldOf('Together with the step before');
    box.click();
    await flush();
    expect(steps(editor)?.[2]).toMatchObject({ immediate: true });
    await click('Move step 3 up');
    expect(steps(editor)?.map(kindOf)).toEqual(['hide', 'highlight', 'wait']);
    await click('Delete step 1');
    await click('Delete step 2');
    expect(steps(editor)?.map(kindOf)).toEqual(['highlight']);
    expect(linkIn(editor)).toContain('"title":"Go"');
    await click('Delete step 1');
    expect(linkIn(editor)).toBeUndefined();
    expect(listed()).toBe(0);
  });
  test('that are not known here are shown by their name and stay', async () => {
    const strange = { spin: { cells: ['b'], speed: 3 } };
    const many = { show: { cells: ['a', 'b'] } };
    const editor = await start(linkOf(strange, many));
    const field = fieldOf('Step 1');
    expect([...field.querySelectorAll('option')].at(-1)?.textContent).toBe('spin');
    expect(field.value).toBe('');
    expect(fieldOf('For').value).toBe('');
    await change('Step 2', 'hide');
    expect(steps(editor)).toEqual([strange, { hide: { cells: ['a', 'b'] } }]);
  });
});

test('every kind is known again, and has what it is for', () => {
  STEP_KINDS.forEach((kind) => {
    const step = stepOf(kind, { hide: { tags: ['x'] }, immediate: true });
    expect(kindOf(step)).toBe(kind);
    const hasAim = !['wait', 'next', 'previous'].includes(kind);
    expect(aimOf(step)).toBe(hasAim ? 'tags x' : undefined);
    if (hasAim) expect(aimOf(withAim(step, 'cells one two'))).toBe('cells one two');
  });
  expect(kindOf({ page: 'last' })).toBeUndefined();
  expect(kindOf({})).toBeUndefined();
});
