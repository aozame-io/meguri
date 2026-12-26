/** Files that some program wrote badly: they are opened as far as they go, or it is said that they are damaged. */
import { expect, test } from 'bun:test';

import { assert, constantFrom, integer, property } from 'fast-check';

import { drawSvg } from '../src/draw/svg';
import { DiagramError } from '../src/file/error';
import {
  connector,
  deckFiles,
  frame,
  group,
  pic,
  preset,
  readFiles,
  solid,
  sp,
  words,
} from './deckSamples';

const BOX = [10, 20, 200, 100] as const;
const THINGS = [
  sp(2, {
    box: BOX,
    form: preset('star5', { adj: 20_000 }),
    look: solid('accent1'),
    text: words('Star', 'sz="2400"', '<a:pPr lvl="1"><a:buChar char="•"/></a:pPr>'),
  }),
  sp(3, { place: '<p:ph type="body" idx="1"/>', text: words('Place') }),
  group(
    4,
    BOX,
    [0, 0, 50, 50],
    sp(5, { box: [0, 0, 50, 50], form: preset('roundRect', { adj: 9 }) }),
  ),
  connector(6, [0, 0, 90, 40], {
    form: preset('bentConnector4', { adj1: 1, adj2: 2 }),
    ties: '<a:stCxn id="2" idx="0"/>',
  }),
  pic(7, BOX, '<a:blip r:embed="p"/><a:srcRect l="10000"/>'),
  frame(
    8,
    BOX,
    `<a:tbl><a:tblPr firstRow="1"/><a:tblGrid><a:gridCol w="9525000"/></a:tblGrid><a:tr h="952500"><a:tc gridSpan="1"><a:txBody>${words('Cell')}</a:txBody></a:tc></a:tr></a:tbl>`,
  ),
  frame(9, BOX, '<c:chart r:id="c"/>'),
].join('');
const CHART =
  '<c:chartSpace xmlns:c="c"><c:chart><c:plotArea><c:barChart><c:barDir val="col"/><c:ser><c:val><c:numRef><c:numCache><c:pt idx="0"><c:v>5</c:v></c:pt></c:numCache></c:numRef></c:val></c:ser></c:barChart></c:plotArea></c:chart></c:chartSpace>';
const FILES = deckFiles({
  slides: [
    {
      things: THINGS,
      leads: { c: ['chart', '../charts/chart1.xml'], p: ['image', '../media/a.png'] },
    },
  ],
  layout: { things: sp(3, { place: '<p:ph type="body" idx="1"/>', box: BOX }) },
  files: { 'ppt/charts/chart1.xml': CHART, 'ppt/media/a.png': new Uint8Array([1, 2, 3]) },
});

async function expectOpenOrTold(files: Record<string, string | Uint8Array>): Promise<void> {
  try {
    // A font may be called anything
    const svg = drawSvg(await readFiles(files)).replaceAll(/font-family="[^"]*"/gu, '');
    expect(svg).not.toMatch(/NaN|Infinity/u);
  } catch (error) {
    expect(error).toBeInstanceOf(DiagramError);
  }
}
const TEXTS = Object.entries(FILES).flatMap(([name, file]) =>
  typeof file === 'string' ? [[name, file] as const] : [],
);
/** The parts of the text that match, one of them replaced. */
function withOther(
  text: string,
  part: RegExp,
  at: number,
  other: (found: string) => string,
): string {
  const found = [...text.matchAll(part)];
  const one = found[at % Math.max(1, found.length)];
  if (one === undefined) return text;
  return text.slice(0, one.index) + other(one[0]) + text.slice(one.index + one[0].length);
}

test('with any value that is none', async () => {
  await assert(
    property(
      constantFrom(...TEXTS),
      integer({ min: 0, max: 2000 }),
      constantFrom('', '-1', '0', '1e999', 'NaN', 'x', '99999999999999', '-99999999999999', '0.5'),
      async ([name, text], at, value) => {
        const wrong = withOther(text, /[=]"[^"]*"/gu, at, () => `="${value}"`);
        await expectOpenOrTold({ ...FILES, [name]: wrong });
      },
    ),
    { numRuns: 400 },
  );
});
test('with any element that is missing', async () => {
  await assert(
    property(constantFrom(...TEXTS), integer({ min: 0, max: 2000 }), async ([name, text], at) => {
      const wrong = withOther(text, /<[\w:]+(?: [^<>]*)?\/>/gu, at, () => '');
      await expectOpenOrTold({ ...FILES, [name]: wrong });
    }),
    { numRuns: 200 },
  );
});
test('with any element that nobody knows', async () => {
  await assert(
    property(constantFrom(...TEXTS), integer({ min: 0, max: 2000 }), async ([name, text], at) => {
      const names = [...new Set(text.match(/<[\w:]+/gu))];
      const known = names[at % names.length]?.slice(1) ?? '';
      const wrong = text.replaceAll(new RegExp(`(</?)${known}(?=[ />])`, 'gu'), '$1x:unknown');
      await expectOpenOrTold({ ...FILES, [name]: wrong });
    }),
    { numRuns: 200 },
  );
});
test('with letters that have no size', async () => {
  const name = 'ppt/slides/slide1.xml';
  await expectOpenOrTold({ ...FILES, [name]: String(FILES[name]).replace('sz="2400"', 'sz="0"') });
});
test('without any one of its files', async () => {
  await Promise.all(
    Object.keys(FILES).map((name) =>
      expectOpenOrTold(Object.fromEntries(Object.entries(FILES).filter(([one]) => one !== name))),
    ),
  );
});
test('a layout and a master that lead to each other do not go around for ever', async () => {
  const name = 'ppt/slideLayouts/_rels/slideLayout1.xml.rels';
  await expectOpenOrTold({
    ...FILES,
    [name]: String(FILES[name]).replace('slideMasters/slideMaster1', 'slideLayouts/slideLayout1'),
  });
});
