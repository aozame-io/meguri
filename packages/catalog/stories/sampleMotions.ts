/** The first screen of an app, whose shapes come one after the other. */
import { readDrawio, type Diagram } from 'meguri/preact';

type Cell = readonly [id: string, text: string, style: string, box: string];
const at = (x: number, y: number, width: number, height: number): string =>
  `x="${String(x)}" y="${String(y)}" width="${String(width)}" height="${String(height)}"`;
const cells: readonly Cell[] = [
  [
    'logo',
    '',
    'ellipse;fillColor=#2f7d4f;strokeColor=none;meguriTitle=Logo;meguriMotion=2400|scale 0:0 600:1:spring|opacity 0:0 200:1;',
    at(80, 70, 80, 80),
  ],
  [
    'leaf',
    '',
    'ellipse;fillColor=#cfe8d6;strokeColor=none;meguriTitle=Leaf;meguriMotion=2400|turn 0:-120 300:-120 1100:0:spring|opacity 0:0 300:0 500:1;',
    at(110, 86, 20, 48),
  ],
  [
    'title',
    'Tea for today',
    'text;align=center;fontSize=22;fontStyle=1;meguriTitle=Title;meguriMotion=2400|y 0:30 600:30 1200:0|opacity 0:0 600:0 1200:1;',
    at(20, 176, 200, 32),
  ],
  [
    'start',
    'Choose one',
    'rounded=1;absoluteArcSize=1;arcSize=14;fillColor=#1f5fbf;strokeColor=none;fontColor=#ffffff;meguriTitle=Button;meguriMotion=2400|y 0:40 1000:40 1600:0|opacity 0:0 1000:0 1600:1|scale 0:1 1900:1 2150:1.08 2400:1;',
    at(40, 250, 160, 44),
  ],
];
const SCREEN =
  'container=1;collapsible=0;meguriClip=1;meguriTitle=Welcome;rounded=1;absoluteArcSize=1;arcSize=28;strokeColor=#c4c9d1;whiteSpace=wrap;html=1;';
const written = cells.map(
  ([id, text, style, box]) =>
    `<mxCell id="${id}" value="${text}" style="${style}whiteSpace=wrap;html=1;" vertex="1" parent="screen"><mxGeometry ${box} as="geometry"/></mxCell>`,
);
export const welcomed: Diagram = await readDrawio(
  `<mxfile><diagram id="p" name="Welcome"><mxGraphModel grid="0"><root><mxCell id="0"/><mxCell id="1" parent="0"/><mxCell id="screen" value="" style="${SCREEN}" vertex="1" parent="1"><mxGeometry ${at(40, 40, 240, 340)} as="geometry"/></mxCell>${written.join('')}</root></mxGraphModel></diagram></mxfile>`,
);
