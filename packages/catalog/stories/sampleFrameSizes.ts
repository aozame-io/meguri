/** The things of one event: a poster on A4, a flyer on B4, and pictures for the web, each a frame of its own size. */
import { readDrawio, type Diagram } from 'meguri/preact';

type Cell = readonly [id: string, parent: string, text: string, style: string, box: string];
const at = (x: number, y: number, width: number, height: number): string =>
  `x="${String(x)}" y="${String(y)}" width="${String(width)}" height="${String(height)}"`;
const frame = (name: string, fill: string): string =>
  `container=1;collapsible=0;meguriClip=1;fillColor=${fill};strokeColor=#c4c9d1;meguriTitle=${name};`;
const words = (size: number, color: string): string =>
  `text;whiteSpace=wrap;fontSize=${String(size)};fontColor=${color};align=left;verticalAlign=top;`;
const round = (fill: string): string => `ellipse;strokeColor=none;fillColor=${fill};`;
const [DARK, LEAF, PALE] = ['#12382a', '#2f7a4d', '#e3f3e8'];

const cells: readonly Cell[] = [
  ['poster', '1', '', frame('Poster', PALE), at(0, 0, 827, 1169)],
  ['poster-sun', 'poster', '', round('#f2c14e'), at(420, 480, 520, 520)],
  ['poster-title', 'poster', 'Tea Fair', words(120, DARK), at(70, 90, 700, 160)],
  ['poster-when', 'poster', 'May 3, by the river', words(44, LEAF), at(76, 260, 680, 70)],
  ['flyer', '1', '', frame('Flyer', '#ffffff'), at(960, 0, 1433, 1012)],
  ['flyer-side', 'flyer', '', `strokeColor=none;fillColor=${DARK};`, at(0, 0, 520, 1012)],
  ['flyer-title', 'flyer', 'Tea Fair', words(96, '#ffffff'), at(60, 80, 420, 130)],
  ['flyer-what', 'flyer', '40 stands, one river', words(64, DARK), at(600, 90, 760, 100)],
  [
    'flyer-map',
    'flyer',
    '',
    `rounded=1;arcSize=4;strokeColor=none;fillColor=${PALE};`,
    at(600, 260, 760, 660),
  ],
  ['story', '1', '', frame('Story', LEAF), at(2530, 0, 1080, 1920)],
  ['story-title', 'story', 'Tea Fair', words(200, '#ffffff'), at(90, 140, 900, 260)],
  ['story-cup', 'story', '', round('#f2c14e'), at(340, 500, 400, 400)],
];
export const framesOfSizes: Diagram = await readDrawio(
  `<mxfile><diagram id="p" name="Tea fair"><mxGraphModel grid="0"><root><mxCell id="0"/><mxCell id="1" parent="0"/>${cells
    .map(
      ([id, parent, text, style, box]) =>
        `<mxCell id="${id}" value="${text}" style="html=1;${style}" vertex="1" parent="${parent}"><mxGeometry ${box} as="geometry"/></mxCell>`,
    )
    .join('')}</root></mxGraphModel></diagram></mxfile>`,
);
