/** Slides for the diagram editor: a short talk about a garden on a roof, in the theme “Forest”. */
import { THEMES } from '@meguri-dev/core';
import { readDiagram, type Diagram, type Thing } from 'meguri/preact';

type Box = readonly [x: number, y: number, width: number, height: number];
const { colors, fonts } = THEMES.forest;
const NAMES: Readonly<Record<string, string>> = {
  paper: 'Paper',
  ink: 'Text',
  title: 'Title',
  accent1: 'Accent 1',
  accent2: 'Accent 2',
  accent3: 'Accent 3',
  accent4: 'Accent 4',
};
type Color = keyof typeof colors;
type Look = Readonly<Record<string, unknown>> & { readonly color?: Color };

const words = (id: string, slot: string, text: string, box: Box, look: Look): object => {
  const { color = slot === 'title' ? 'title' : 'ink', ...rest } = look;
  return {
    kind: 'shape',
    id,
    parent: 'l',
    slot,
    text,
    box,
    shape: 'text',
    styled: { color: `theme-${color}` },
    look: { fill: null, stroke: null },
    textLook: {
      align: 'left',
      color: colors[color],
      family: slot === 'title' ? fonts.title : fonts.body,
      inset: { top: 6, right: 6, bottom: 6, left: 6 },
      ...rest,
    },
  };
};
const bed = (id: string, text: string, fill: Color, box: Box, link?: string): object => ({
  kind: 'shape',
  id,
  parent: 'l',
  text,
  box,
  shape: 'rectangle',
  link,
  styled: { fill: `theme-${fill}`, color: 'theme-paper' },
  look: { fill: colors[fill], stroke: null, rounded: true },
  textLook: { size: 26, bold: true, color: colors.paper, family: fonts.body },
});
const slide = (id: string, name: string, paper: Color, things: readonly object[]) => ({
  id,
  name,
  grid: false,
  background: colors[paper],
  slide: { width: 1280, height: 720 },
  things: [{ kind: 'layer', id: 'l' }, ...things],
});
const TITLE = { size: 44, bold: true };
const NOTE = { size: 24, align: 'center', valign: 'top' };
const TEXT = { size: 28, valign: 'top', lineHeight: 1.5 };

export const talk: Diagram = await readDiagram(
  JSON.stringify({
    type: 'meguri',
    version: 1,
    styles: {
      fonts,
      colors: Object.entries(colors).map(([color, value]) => ({
        id: `theme-${color}`,
        name: NAMES[color],
        color: value,
      })),
    },
    pages: [
      slide('s1', 'Slide 1', 'accent1', [
        words('t1', 'title', 'A garden on the roof', [90, 173, 1100, 216], {
          size: 72,
          bold: true,
          valign: 'bottom',
          color: 'paper',
        }),
        words('u1', 'subtitle', 'What we grew in a year', [90, 410, 1100, 115], {
          size: 32,
          valign: 'top',
          color: 'paper',
        }),
      ]),
      slide('s2', 'Slide 2', 'paper', [
        words('t2', 'title', 'Three beds, three seasons', [90, 50, 1100, 101], TITLE),
        bed('b1', 'Peas in spring', 'accent1', [90, 200, 340, 300]),
        bed('b2', 'Tomatoes in summer', 'accent3', [470, 200, 340, 300]),
        bed('b3', 'Kale in autumn', 'accent4', [850, 200, 340, 300], 'data:page/id,s3'),
        words('n1', 'body', 'Sown in March', [90, 520, 340, 80], NOTE),
        words('n2', 'body', 'Under glass until May', [470, 520, 340, 80], NOTE),
        words('n3', 'body', 'Sweeter after a frost', [850, 520, 340, 80], NOTE),
      ]),
      slide('s3', 'Slide 3', 'paper', [
        words('t3', 'title', 'What comes next', [90, 50, 1100, 101], TITLE),
        words(
          'w3',
          'body',
          'A barrel for the rain\nTwo more beds by the stairs\nLunch up there on Fridays',
          [90, 180, 1100, 475],
          TEXT,
        ),
      ]),
    ],
  }),
);

const TURNS: Readonly<Record<string, number>> = { b1: 1, n1: 1, b2: 2, n2: 2, b3: 3, n3: 3 };
const inTurn = (thing: Thing): Thing => {
  const turn = TURNS[thing.id];
  const as = thing.id.startsWith('b') ? 'rise' : 'fade';
  return turn === undefined ? thing : { ...thing, enters: { turn, as } };
};
const [, second, third] = talk.pages;
if (second === undefined || third === undefined) throw new Error('the talk has three slides');
/** The second slide of the talk, with one bed after the other. */
export const beds: Diagram = {
  ...talk,
  pages: [{ ...second, things: second.things.map(inTurn) }, third],
};

const picked = (
  as: 'column' | 'line' | 'pie',
  series: readonly string[],
  rows: readonly (readonly [string, ...number[]])[],
): object => ({
  as,
  series,
  rows: rows.map(([label, ...values]) => ({ label, values })),
  colors: [colors.accent1, colors.accent3, colors.accent2, colors.accent4],
});
const chart = (id: string, title: string, box: Box, about: object): object => ({
  kind: 'shape',
  id,
  parent: 'l',
  text: title,
  box,
  shape: 'chart',
  chart: about,
  styled: { color: 'theme-ink' },
  look: { fill: null, stroke: null },
  textLook: { size: 18, bold: true, color: colors.ink, family: fonts.body, valign: 'top' },
});
/** What the garden gave, as numbers. */
export const harvest: Diagram = await readDiagram(
  JSON.stringify({
    type: 'meguri',
    version: 1,
    pages: [
      slide('h1', 'Harvest', 'paper', [
        words('t1', 'title', 'What the beds gave', [90, 50, 1100, 101], TITLE),
        chart('c1', 'Kilos in a month', [90, 170, 540, 500], {
          ...picked(
            'column',
            ['Last year', 'This year'],
            [
              ['May', 4, 6],
              ['June', 9, 14],
              ['July', 15, 21],
              ['August', 13, 24],
            ],
          ),
          numbers: true,
        }),
        chart('c2', 'Hours of sun in a day', [660, 170, 530, 240], {
          ...picked(
            'line',
            ['Hours'],
            [
              ['May', 7],
              ['June', 9],
              ['July', 10],
              ['August', 8],
            ],
          ),
        }),
        chart('c3', 'Where it went', [660, 430, 530, 240], {
          ...picked(
            'pie',
            ['Kilos'],
            [
              ['Kitchen', 38],
              ['Neighbors', 18],
              ['Jam', 9],
            ],
          ),
          numbers: true,
        }),
      ]),
    ],
  }),
);

/** A plan, and the slide that shows it. */
export const planned: Diagram = await readDiagram(
  JSON.stringify({
    type: 'meguri',
    version: 1,
    pages: [
      slide('s1', 'The plan', 'paper', [
        words('t1', 'title', 'Where the water goes', [90, 50, 1100, 101], TITLE),
        { kind: 'shape', id: 'plan', shape: 'image', box: [90, 180, 1100, 475], shows: 'pipes' },
      ]),
      {
        id: 'pipes',
        name: 'Pipes',
        arrange: 'right',
        things: [
          { id: 'rain', shape: 'cloud', text: 'Rain' },
          { id: 'tank', shape: 'cylinder', text: 'Tank' },
          { id: 'beds', text: 'Beds' },
          { from: 'rain', to: 'tank' },
          { from: 'tank', to: 'beds', text: 'at night' },
        ],
      },
    ],
  }),
);
