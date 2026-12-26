/** A shop on a phone, where not everything begins with a press: a menu under the pointer, a price as long as a button is held, an order that is pulled, and a word of thanks that goes by itself. */
import { readDrawio, type Diagram } from 'meguri/preact';

const WRAP = 'whiteSpace=wrap;html=1;';
const SCREEN = `container=1;collapsible=0;rounded=1;absoluteArcSize=1;arcSize=24;verticalAlign=top;spacingTop=16;fontStyle=1;fontSize=16;strokeColor=#c4c9d1;${WRAP}`;
const BUTTON = `rounded=1;absoluteArcSize=1;arcSize=16;fontStyle=1;strokeColor=none;${WRAP}`;
const FULL = `${BUTTON}fillColor=#1e7a3c;fontColor=#ffffff;`;
const QUIET = `${BUTTON}fillColor=#e6f2e9;fontColor=#1e5c30;`;

type Place = readonly [x: number, y: number, width: number, height: number];
const cell = (
  [id, parent]: readonly [string, string],
  text: string,
  style: string,
  [x, y, width, height]: Place,
): string =>
  `<mxCell id="${id}" value="${text}" style="${style}" vertex="1" parent="${parent}"><mxGeometry x="${String(x)}" y="${String(y)}" width="${String(width)}" height="${String(height)}" as="geometry"/></mxCell>`;
const move = (id: string, [from, to]: readonly [string, string], style: string): string =>
  `<mxCell id="${id}" style="html=1;edgeStyle=orthogonalEdgeStyle;${style}" edge="1" parent="1" source="${from}" target="${to}"><mxGeometry relative="1" as="geometry"/></mxCell>`;

export const hands: Diagram = await readDrawio(
  `<mxfile><diagram id="p" name="Phone"><mxGraphModel grid="1"><root><mxCell id="0"/><mxCell id="1" parent="0"/>${[
    cell(['tea', '1'], 'Green tea', SCREEN, [40, 40, 220, 380]),
    cell(['kinds', 'tea'], 'Kinds', QUIET, [16, 56, 88, 40]),
    cell(['price', 'tea'], 'Hold to see the price', QUIET, [16, 240, 188, 48]),
    cell(['order', 'tea'], 'Pull to order', FULL, [16, 308, 188, 48]),
    cell(['menu', '1'], 'Leaves, bags or powder', SCREEN, [360, 40, 180, 100]),
    cell(['cost', '1'], '12 euros for 100 g', SCREEN, [360, 220, 220, 100]),
    cell(
      ['thanks', '1'],
      'Thank you!',
      `${SCREEN}meguriDeeds=back @ wait 900,back @ key Escape;`,
      [680, 40, 220, 380],
    ),
    move(
      'look',
      ['kinds', 'menu'],
      'meguriPassage=over 150 under;meguriShade=none;meguriTrigger=hover;',
    ),
    move(
      'hold',
      ['price', 'cost'],
      'meguriPassage=over 200 bottom;meguriEase=spring;meguriTrigger=hold;',
    ),
    move('pull', ['order', 'thanks'], 'meguriPassage=push 250;meguriTrigger=drag;'),
  ].join('')}</root></mxGraphModel></diagram></mxfile>`,
);
