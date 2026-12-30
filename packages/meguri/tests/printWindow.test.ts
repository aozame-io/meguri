/** The window that asks for the paper: how many sheets it says there will be, and what is printed then. */
import { afterEach, expect, test } from 'bun:test';

import { flush, setupDom, waitFor } from '../../../tests/dom';
import { all, clear, draw, one } from '../../../tests/stage';
import { readDiagram } from '../../core/src/file/open';
import { readDrawio } from '../../core/src/file/read';
import type { Diagram } from '../../core/src/model';
import { cells, fileOf, vertex } from '../../core/tests/samples';
import { printed, type PrintLook } from '../src/printing';
import { PrintWindow } from '../src/printWindow';
import { en } from '../src/wordsEn';

setupDom();
afterEach(clear);

const page = (width: number, height: number): string =>
  cells(vertex('a', '', '', `x="0" y="0" width="${String(width)}" height="${String(height)}"`));
/** Opens the window for a drawing with these pages, and gives what was printed. */
const open = async (...pages: readonly string[]): Promise<PrintLook[]> =>
  openFor(await readDrawio(fileOf(...pages)));
async function openFor(diagram: Diagram, at = 0): Promise<PrintLook[]> {
  const asked: PrintLook[] = [];
  draw(PrintWindow, {
    id: 'print',
    of: { diagram, page: at, chosen: [], formulas: undefined },
    words: en,
    onPrint(look: PrintLook) {
      asked.push(look);
    },
  });
  await waitFor(() => all('[role="status"]').length > 0);
  await flush();
  return asked;
}
const field = (label: string): HTMLInputElement | HTMLSelectElement | undefined =>
  all('label')
    .find((row) => row.querySelector('span')?.textContent === label)
    ?.querySelector<HTMLInputElement | HTMLSelectElement>('input, select') ?? undefined;
const set = async (label: string, value: string): Promise<void> => {
  const found = field(label);
  if (found === undefined) throw new Error(`no field ${label}`);
  found.value = value;
  const name = found.tagName === 'SELECT' ? 'change' : 'input';
  found.dispatchEvent(new Event(name, { bubbles: true }));
  await flush();
};
const said = (): string => one('[role="status"]').textContent;
const button = (): HTMLButtonElement => {
  const found = all('button').find(({ textContent }) => textContent === 'Print…');
  if (!(found instanceof HTMLButtonElement)) throw new Error('no button to print');
  return found;
};
const preview = (): string => decodeURIComponent(one('img').getAttribute('src') ?? '');

test('without a paper each page is a sheet as large as what is on it', async () => {
  const asked = await open(page(2000, 100), page(100, 100));
  expect(said()).toBe('2 sheets');
  expect(field('Orientation')).toBeUndefined();
  await set('Pages', 'this');
  expect(said()).toBe('1 sheet');
  button().click();
  expect(asked).toEqual([{ page: 0, paper: undefined, own: true }]);
});

test('a drawing that is wider than the paper goes over as many sheets as it needs', async () => {
  const asked = await open(page(2000, 100));
  // One page has none to choose from
  expect(field('Pages')).toBeUndefined();
  await set('Paper', 'A4');
  expect(said()).toBe('1 sheet');
  await set('Size', 'percent');
  // 2000 pixels are 529 mm, and an A4 sheet on its side has 277 mm without the margins
  expect(said()).toBe('2 sheets');
  expect(preview()).toContain('stroke-dasharray');
  await set('Orientation', 'portrait');
  // 190 mm on each
  expect(said()).toBe('3 sheets');
  await set('Margin', '50');
  // 110 mm on each
  expect(said()).toBe('5 sheets');
  button().click();
  expect(asked).toEqual([
    {
      page: undefined,
      paper: {
        paper: 'A4',
        turned: 'portrait',
        fit: 'percent',
        across: 2,
        percent: 100,
        margin: 50,
      },
      own: false,
    },
  ]);
});

test('the width can be spread over a number of sheets', async () => {
  await open(page(2000, 100));
  await set('Paper', 'A4');
  await set('Size', 'across');
  expect(said()).toBe('2 sheets');
  await set('Sheets side by side', '4');
  expect(said()).toBe('4 sheets');
});

test('so many sheets that the browser would stop are not printed', async () => {
  const asked = await open(page(2000, 2000));
  await set('Paper', 'A4');
  await set('Size', 'percent');
  await set('Percent', '1000');
  expect(said()).toContain('No more than 200 sheets');
  expect(button().disabled).toBe(true);
  button().click();
  expect(asked).toEqual([]);
  await set('Percent', '100');
  expect(button().disabled).toBe(false);
});

test('each frame gets a sheet of its own size, and what is around them is left out', async () => {
  const frame = (id: string, place: string): string =>
    vertex(id, id, 'container=1;collapsible=0;', place);
  const mixed = cells(
    frame('B4', 'x="900" y="20" width="1012" height="1433"') +
      frame('A4', 'x="0" y="0" width="827" height="1169"') +
      vertex('note', 'Beside', '', 'x="0" y="3000" width="100" height="40"'),
  );
  const asked = await open(mixed, page(100, 100));
  await set('Paper', 'frames');
  expect(said()).toBe('3 sheets');
  expect(preview()).toContain('>A4<');
  expect(preview()).not.toContain('Beside');
  button().click();
  const [look] = asked;
  if (look === undefined) throw new Error('nothing is printed');
  const made = printed(await readDrawio(fileOf(mixed, page(100, 100))), 'All', {}, look);
  // From left to right, whichever was drawn first
  expect(made.indexOf('>A4<')).toBeLessThan(made.indexOf('>B4<'));
  expect(made).toContain('@page p0{size:210.058mm 296.926mm');
  expect(made).toContain('@page p0-1{size:257.048mm 363.982mm');
  expect(made).toContain('@page p1{');
  expect(made).not.toContain('Beside');
});

test('without frames there is no such choice', async () => {
  await open(page(100, 100));
  const options = [...(field('Paper')?.querySelectorAll('option') ?? [])].map(({ value }) => value);
  expect(options).not.toContain('frames');
});

/** A diagram that the first slide shows, a page that nothing shows, and two slides, of which one shows the other. */
const talk = (): Promise<Diagram> => {
  const slide = { width: 1280, height: 720 };
  const shape = (id: string, text: string) => ({ id, text, box: [0, 0, 120, 60] });
  const showing = (id: string, shows: string) => ({
    id,
    shape: 'image',
    box: [100, 100, 600, 300],
    shows,
  });
  const pages = [
    { id: 'plan', name: 'Plan', things: [shape('a', 'Only the plan')] },
    { id: 'more', name: 'More', things: [shape('b', 'Beside the talk')] },
    { id: 's1', name: '1', slide, things: [shape('c', 'First slide'), showing('d', 'plan')] },
    { id: 's2', name: '2', slide, things: [shape('e', 'Second slide'), showing('f', 's1')] },
  ];
  return readDiagram(JSON.stringify({ type: 'meguri', version: 1, pages }));
};
const sheetsOf = (html: string): number => html.split('<div class="sheet').length - 1;

test('a diagram that is on a slide has no sheet of its own, unless that is asked for', async () => {
  const diagram = await talk();
  // The page that is open is the one that is left out
  const asked = await openFor(diagram, 0);
  expect(said()).toBe('3 sheets');
  expect(preview()).toContain('Beside the talk');
  button().click();
  await set('Pages', 'all');
  expect(said()).toBe('4 sheets');
  expect(preview()).toContain('Only the plan');
  button().click();
  await set('Pages', 'this');
  expect(said()).toBe('1 sheet');
  button().click();
  const made = asked.map((look) => printed(diagram, 'Talk', {}, look));
  expect(made.map(sheetsOf)).toEqual([3, 4, 1]);
  expect(made[0]).not.toContain('>Only the plan<');
  expect(made[0]).toContain('First slide');
  expect(made[1]).toContain('Only the plan');
  expect(made[2]).toContain('Only the plan');
});

test('a drawing without such pages has the choices as before', async () => {
  await open(page(100, 100), page(100, 100));
  const options = [...(field('Pages')?.querySelectorAll('option') ?? [])];
  expect(options.map(({ textContent }) => textContent)).toEqual(['All pages', 'This page']);
});
