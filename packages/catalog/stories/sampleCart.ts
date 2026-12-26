/** A shop on a phone that remembers: how many packs are wanted, whether they are wrapped, and that nothing can be ordered while there are none. */
import { readDrawio, type Diagram } from 'meguri/preact';

const STYLES = JSON.stringify({
  lengths: [{ id: 'packs', name: 'Packs', length: 0 }],
  switches: [{ id: 'wrapped', name: 'Wrapped as a gift', on: false }],
}).replaceAll('"', '&quot;');

const SCREEN =
  'container=1;collapsible=0;rounded=1;absoluteArcSize=1;arcSize=24;verticalAlign=top;spacingTop=16;fontStyle=1;fontSize=16;strokeColor=#c4c9d1;';
const BUTTON = 'rounded=1;absoluteArcSize=1;arcSize=16;fontStyle=1;strokeColor=none;';
const FULL = `${BUTTON}fillColor=#1e7a3c;fontColor=#ffffff;`;
const QUIET = `${BUTTON}fillColor=#e6f2e9;fontColor=#1e5c30;`;
const TEXT = 'text;strokeColor=none;fillColor=none;align=center;';

type Place = readonly [x: number, y: number, width: number, height: number];
const cell = (
  [id, parent]: readonly [string, string],
  text: string,
  style: string,
  [x, y, width, height]: Place,
): string =>
  `<mxCell id="${id}" value="${text}" style="${style}whiteSpace=wrap;html=1;" vertex="1" parent="${parent}"><mxGeometry x="${String(x)}" y="${String(y)}" width="${String(width)}" height="${String(height)}" as="geometry"/></mxCell>`;
const way = (id: string, to: string, style: string): string =>
  `<mxCell id="${id}" style="html=1;edgeStyle=orthogonalEdgeStyle;${style}" edge="1" parent="1" source="order" target="${to}"><mxGeometry relative="1" as="geometry"/></mxCell>`;

export const cart: Diagram = await readDrawio(
  `<mxfile><diagram id="c" name="Cart"><mxGraphModel grid="1"><root><object id="0" label="" meguriStyles="${STYLES}"><mxCell/></object><mxCell id="1" parent="0"/>${[
    cell(['tea', '1'], 'Green tea', SCREEN, [40, 40, 220, 380]),
    cell(['less', 'tea'], 'One less', `${QUIET}meguriDeeds=add packs n-1;`, [16, 72, 60, 48]),
    cell(
      ['count', 'tea'],
      '0',
      `${TEXT}fontSize=28;fontStyle=1;meguriWords=packs;`,
      [80, 72, 60, 48],
    ),
    cell(['more', 'tea'], 'One more', `${QUIET}meguriDeeds=add packs n1;`, [144, 72, 60, 48]),
    cell(
      ['wrap', 'tea'],
      'Wrap as a gift',
      `${QUIET}meguriDeeds=turn wrapped;`,
      [16, 144, 188, 48],
    ),
    cell(
      ['ribbon', 'tea'],
      'With a red ribbon',
      `${TEXT}fontColor=#a4262c;meguriShown=wrapped;`,
      [16, 200, 188, 32],
    ).replace('vertex=', 'visible="0" vertex='),
    cell(['order', 'tea'], 'Order', FULL, [16, 308, 188, 48]),
    cell(['none', '1'], 'Your cart is empty', SCREEN, [50, 500, 200, 100]),
    cell(['thanks', '1'], 'Thank you!', SCREEN, [380, 40, 220, 380]),
    cell(
      ['sum', 'thanks'],
      '0',
      `${TEXT}fontSize=40;fontStyle=1;meguriWords=packs;`,
      [16, 80, 188, 60],
    ),
    cell(['coming', 'thanks'], 'packs are on their way', TEXT, [16, 144, 188, 32]),
    way('empty', 'none', 'meguriPassage=over 150;meguriWhen=packs is n0;'),
    way('sent', 'thanks', 'exitX=1;exitY=0.5;entryX=0;entryY=0.5;meguriPassage=push 250;'),
  ].join('')}</root></mxGraphModel></diagram></mxfile>`,
);
