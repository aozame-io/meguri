/** What a library lends and to whom, as entities with their attributes, and signs beside them, for the diagram editor. */
import { readDrawio, type Diagram } from 'meguri/preact';

type Place = readonly [x: number, y: number, width: number, height: number];
const box = (id: string, text: string, style: string, [x, y, width, height]: Place): string =>
  `<mxCell id="${id}" value="${text}" style="html=1;whiteSpace=wrap;${style}" vertex="1" parent="1"><mxGeometry x="${x}" y="${y}" width="${width}" height="${height}" as="geometry"/></mxCell>`;
const line = (from: string, to: string): string =>
  `<mxCell id="${from}-${to}" value="" style="html=1;endArrow=none;" edge="1" parent="1" source="${from}" target="${to}"><mxGeometry relative="1" as="geometry"/></mxCell>`;
const ENTITY = 'fillColor=#dae8fc;strokeColor=#6c8ebf;';
const RELATION = 'rhombus;fillColor=#fff2cc;strokeColor=#d6b656;';
const PLAIN = 'ellipse;';

export const library: Diagram = await readDrawio(
  `<mxfile><diagram id="e" name="Library"><mxGraphModel grid="1"><root><mxCell id="0"/><mxCell id="1" parent="0"/>${[
    box('reader', 'Reader', ENTITY, [40, 120, 110, 50]),
    box('lends', 'borrows', RELATION, [220, 110, 120, 70]),
    box('book', 'Book', ENTITY, [410, 120, 110, 50]),
    box('has', 'has', `${RELATION}double=1;`, [405, 240, 120, 70]),
    box('copy', 'Copy', `${ENTITY}double=1;`, [410, 370, 110, 50]),
    box('card', 'Card number', `${PLAIN}fontStyle=4;`, [0, 30, 100, 44]),
    box('age', 'Age', `${PLAIN}dashed=1;`, [120, 30, 70, 44]),
    box('isbn', 'ISBN', `${PLAIN}fontStyle=4;`, [370, 30, 80, 44]),
    box('authors', 'Authors', 'shape=doubleEllipse;', [480, 30, 90, 44]),
    box(
      'back',
      '',
      'shape=mxgraph.arrows2.uTurnArrow;dy=11;dx=30;arrowHead=43;fillColor=#d5e8d4;strokeColor=#82b366;',
      [40, 250, 90, 90],
    ),
    box(
      'fine',
      'Late',
      'shape=mxgraph.basic.flash;fillColor=#f8cecc;strokeColor=#b85450;',
      [170, 250, 60, 90],
    ),
    box(
      'loved',
      'Loved',
      'shape=mxgraph.basic.heart;fillColor=#f8cecc;strokeColor=#b85450;',
      [270, 260, 80, 70],
    ),
    box(
      'note',
      'Two weeks at most',
      'shape=mxgraph.flowchart.annotation_1;align=left;spacingLeft=6;',
      [40, 380, 130, 40],
    ),
    ...[
      ['reader', 'lends'],
      ['lends', 'book'],
      ['book', 'has'],
      ['has', 'copy'],
      ['card', 'reader'],
      ['age', 'reader'],
      ['isbn', 'book'],
      ['authors', 'book'],
    ].map(([from = '', to = '']) => line(from, to)),
  ].join('')}</root></mxGraphModel></diagram></mxfile>`,
);
