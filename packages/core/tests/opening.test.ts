import { afterEach, describe, expect, test } from 'bun:test';

import { setupDom } from '../../../tests/dom';
import { pageCommands } from '../src/editor/pages';
import { stepsOf } from '../src/file/actions';
import { readDiagram, writeDiagram } from '../src/file/open';
import { readOwn } from '../src/file/ownRead';
import { writeOwn } from '../src/file/ownWrite';
import type { Page } from '../src/model';
import type { Opening } from '../src/opening';
import { createPresenter } from '../src/play/presenter';
import { endAll, linkOf, open, until } from './actingLink';
import { hostOf, withPlaces } from './handSamples';
/** What a page does by itself while it is presented. */
import { thingId } from './ids';
import { pageOf, shape } from './playSamples';

setupDom();
afterEach(endAll);

const HIDE = { hide: { cells: ['a'] } };
const opened = async (opening: Opening, isCalm = false) => {
  const all = await open(linkOf({ show: { cells: ['a'] } }), { isCalm });
  const { editor } = all;
  editor.set({ fixed: false });
  editor.edit((page): Page => ({ ...page, opening }));
  editor.set({ fixed: true });
  return all;
};

describe('the steps of a page', () => {
  test('go on, and begin again from how the page is drawn', async () => {
    const { commands, hidden } = await opened({ link: linkOf(HIDE) });
    expect(hidden()).toEqual([]);
    commands.playOpening();
    expect(hidden()).toEqual(['a']);
    // As if somebody had pressed a link in between
    commands.playOpening();
    await until(() => hidden().length === 1);
  });
  test('once, or not at all', async () => {
    const steps = linkOf(HIDE, { wait: 20 }, { show: { cells: ['a'] } });
    const once = await opened({ link: steps, once: true });
    once.commands.playOpening();
    await until(() => once.hidden().length === 0);
    await Bun.sleep(1200);
    expect(once.hidden()).toEqual([]);
    const off = await opened({ link: linkOf(HIDE), off: true });
    off.commands.playOpening();
    expect(off.hidden()).toEqual([]);
  });
  test('begin again after a rest', async () => {
    const steps = linkOf({ wait: 20 }, HIDE);
    const { commands, hidden } = await opened({ link: steps });
    commands.playOpening();
    await until(() => hidden().length === 1);
    await until(() => hidden().length === 0);
    await until(() => hidden().length === 1);
  });
  test('go on in the presentation, and end with it', () => {
    const restore = withPlaces();
    const page = {
      ...pageOf(shape(thingId('a'), 0), shape(thingId('b'), 300)),
      opening: { link: linkOf(HIDE) },
    };
    const presenter = createPresenter(hostOf(), { diagram: { pages: [page], kept: undefined } });
    const { editor } = presenter.stage;
    expect(editor.seen().things.find(({ id }) => id === 'a')?.hidden).toBe(true);
    expect(editor.page().things.find(({ id }) => id === 'a')?.hidden).toBe(false);
    presenter.destroy();
    restore();
  });
  test('are for the copies on a second page, and so are the links', async () => {
    const { editor } = await opened({ link: linkOf(HIDE) });
    editor.set({ fixed: false });
    pageCommands(editor).duplicatePage('Copy');
    const { things, opening } = editor.page();
    const copy = things.find((one) => one.kind === 'shape' && one.look.opacity === 0.5)?.id;
    expect(copy).not.toBe('a');
    expect(stepsOf(opening?.link ?? '')).toEqual([{ hide: { cells: [copy] } }]);
    const link = things.find((one) => one.link !== undefined)?.link ?? '';
    expect(stepsOf(link)).toEqual([{ show: { cells: [copy] } }]);
  });
});

const drawio = (animation: object): string =>
  `<mxfile><diagram id="p" name="One"><mxGraphModel><root><UserObject label="" animation="${JSON.stringify({ animation }).replaceAll('"', '&quot;')}" id="0"><mxCell/></UserObject><mxCell id="1" parent="0"/></root></mxGraphModel></diagram></mxfile>`;

describe('in a file', () => {
  const steps = [{ fadeOut: { cells: ['*'] } }, { fadeIn: { cells: ['2'] }, strange: 1 }];
  test('of diagrams.net it is read, stays as it was, and is changed', async () => {
    const text = drawio({ steps, loop: false, strange: 2 });
    const diagram = await readDiagram(text);
    const [page] = diagram.pages;
    expect(page?.opening).toEqual({ link: linkOf(...steps), once: true });
    expect(writeDiagram(diagram)).toContain(/animation="[^"]*"/u.exec(text)?.[0] ?? '-');
    if (page === undefined) return;
    const changed = { ...page, opening: { link: linkOf(steps[0]), off: true } as const };
    const again = await readDiagram(writeDiagram({ ...diagram, pages: [changed] }));
    expect(again.pages[0]?.opening).toEqual(changed.opening);
    expect(writeDiagram(again)).toContain('&quot;strange&quot;:2');
    const without = writeDiagram({ ...diagram, pages: [{ ...page, opening: undefined }] });
    expect(without).not.toContain('animation');
  });
  test('of our own', () => {
    const opening: Opening = { link: linkOf(...steps), off: true };
    const diagram = { pages: [{ ...pageOf(shape(thingId('a'), 0)), opening }], kept: undefined };
    expect(readOwn(JSON.parse(writeOwn(diagram))).pages[0]?.opening).toEqual(opening);
  });
});
