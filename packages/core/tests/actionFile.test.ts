/** What the links of a drawing say that they do: what they are for, and what of it is taken from a file. */
import { afterEach, describe, expect, test } from 'bun:test';

import { actionsOf, stepsOf, withSteps } from '../src/file/actions';
import { writeDiagram } from '../src/file/open';
import { endAll, follow, linkOf, open } from './actingLink';

afterEach(endAll);

describe('what the actions are for', () => {
  const HIDE = { hide: {} };
  test.each<[string, object, string[]]>([
    ['a tag', { tags: ['x'] }, ['a', 'b']],
    ['all of the tags', { tags: ['x', 'y'] }, ['b']],
    ['one of the tags', { tags: ['x', 'y'], tagsMatch: 'or' }, ['a', 'b']],
    ['a layer and what is in it', { layers: ['top'] }, ['top', 'c']],
    [
      'a layer and a tag together, without one',
      { layers: ['top'], tags: ['x'], excludeCells: ['a', 'top'] },
      ['b', 'c'],
    ],
    ['nothing that is not there', { cells: ['a', 'gone'] }, ['a']],
  ])('%s', async (_, aim, hidden) => {
    const opened = await follow({ ...HIDE, hide: aim });
    expect(opened.hidden().toSorted()).toEqual(hidden.toSorted());
  });
  test('the tags that are shown, hidden and toggled by name', async () => {
    const only = await follow({ tags: { visible: ['y'] } });
    expect(only.hidden()).toEqual(['a']);
    const without = await follow({ tags: { hidden: ['y'] } });
    expect(without.hidden()).toEqual(['b']);
    const other = await follow({ tags: { toggle: ['x'] } });
    expect(other.hidden()).toEqual(['a', 'b']);
  });
  test('a link that finds nothing is none', async () => {
    const { commands } = await open(linkOf({ highlight: { cells: ['gone'] } }, { wait: 10 }));
    expect(commands.hasLink('press')).toBe(false);
    expect(commands.follow('press')).toBe(false);
  });
});

describe('in the file', () => {
  test.each([
    [{ viewbox: { x: 0, y: 0, width: 0, height: 10 } }],
    [{ viewbox: { width: 'wide' } }],
    [{ style: { cells: ['a'], key: 'fillColor' } }],
    [{ toggleStyle: { cells: ['a'] } }],
    [{ page: 'last' }],
    [{ wait: 100 }],
    [{ fadeIn: 'a' }],
    [{ spin: { cells: ['a'] } }],
  ])('%j is passed over', (action) => {
    expect(actionsOf(linkOf(action))).toBeUndefined();
  });
  test('no time is longer than a minute or runs backwards, and there are not too many', () => {
    const times = actionsOf(linkOf({ fadeIn: { delay: 1e12 } }, { fadeIn: { delay: -5 } }));
    expect(times).toMatchObject([{ time: 60_000 }, { time: 0 }]);
    const many = Array.from({ length: 5000 }, () => ({ show: { cells: ['a'] } }));
    expect(actionsOf(linkOf(...many))).toHaveLength(500);
  });
  test('the steps are taken and put back with all that is not known', async () => {
    const link = `data:action/json,${JSON.stringify({ title: 'Go', actions: [{ spin: { cells: ['a'] } }, { hide: { cells: ['a'], transient: false } }] })}`;
    const steps = stepsOf(link) ?? [];
    expect(withSteps(link, steps)).toBe(link);
    expect(withSteps(link, steps.slice(0, 1))).toContain('"title":"Go"');
    expect(stepsOf('https://example.com')).toBeUndefined();
    const { editor, commands } = await open(link);
    commands.follow('press');
    expect(writeDiagram(editor.diagram(), 'drawio')).toContain('&quot;spin&quot;');
  });
});
