/** A drawing as other programs save it, with looks that the panel of the diagram editor has no fields for. */
import { readDrawio } from 'meguri/preact';

const escaped = (text: string): string =>
  text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
type Box = readonly [x: number, y: number, width: number, height: number];
const box = (id: string, value: string, style: string, [x, y, width, height]: Box): string =>
  `<mxCell id="${id}" value="${escaped(value)}" style="html=1;whiteSpace=wrap;${style}" vertex="1" parent="1"><mxGeometry x="${String(x)}" y="${String(y)}" width="${String(width)}" height="${String(height)}" as="geometry"/></mxCell>`;
const line = (from: string, to: string, style: string, value = ''): string =>
  `<mxCell id="${from}-${to}" value="${escaped(value)}" style="html=1;${style}" edge="1" parent="1" source="${from}" target="${to}"><mxGeometry relative="1" as="geometry"/></mxCell>`;

const LEAF =
  'PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCI+PHBhdGggZD0iTTQgMjBDNCA4IDEyIDQgMjEgM2MwIDEwLTQgMTctMTUgMTVMNCAyMFoiIGZpbGw9IiMyZTdkMzIiLz48L3N2Zz4=';
const CLASS = 'align=left;verticalAlign=top;spacingLeft=6;spacingRight=6;spacingTop=4;';

export const foreign = await readDrawio(
  `<mxfile><diagram id="f" name="Greenhouse"><mxGraphModel grid="1"><root><mxCell id="0"/><mxCell id="1" parent="0"/>${[
    box(
      'plant',
      '<div style="text-align: center"><b>Plant</b></div><hr>name: string<br>water: number<hr>grow()',
      `${CLASS}fillColor=#e8f5e9;`,
      [40, 40, 160, 120],
    ),
    box(
      'bed',
      '<div style="text-align: center"><b>Bed</b></div><hr>plants: Plant[]<br>size: number, m<sup>2</sup>',
      `${CLASS}fillColor=#fff8e1;`,
      [320, 40, 180, 100],
    ),
    box(
      'air',
      'CO<sub>2</sub> and <span style="background-color: #fff176">warm</span> air',
      'ellipse;fillColor=#ffffff;gradientColor=#64b5f6;gradientDirection=radial;fillOpacity=70;strokeOpacity=50;',
      [340, 210, 140, 70],
    ),
    box(
      'shop',
      'Garden shop',
      `shape=label;rounded=1;fontStyle=1;align=left;spacingLeft=40;imageWidth=26;imageHeight=26;image=data:image/svg+xml,${LEAF};`,
      [40, 220, 160, 50],
    ),
    box(
      'prices',
      '<b>Prices</b><table border="1" bordercolor="#7a8b99"><tr style="background: #e6efe6"><th>Plant</th><th>Pots</th><th>Yen</th></tr><tr><td>Fern<br>and moss</td><td>12</td><td align="right">800</td></tr><tr><td>Lemon balm</td><td>3</td><td align="right">450</td></tr><tr><td>Basil</td><td colspan="2" bgcolor="#ffeecc">sold out</td></tr></table>',
      'align=left;spacingLeft=8;fillColor=#ffffff;',
      [40, 300, 200, 120],
    ),
    box(
      'open',
      'Open',
      'rounded=1;glass=1;fillColor=#1976d2;fontColor=#ffffff;',
      [280, 330, 90, 40],
    ),
    box('sun', '', 'shape=mxgraph.basic.sun;fillColor=#fff176;', [400, 320, 60, 60]),
    box('love', '', 'shape=mxgraph.basic.heart;fillColor=#f8bbd0;', [480, 325, 50, 50]),
    line(
      'bed',
      'plant',
      'edgeStyle=entityRelationEdgeStyle;startArrow=ERmandOne;endArrow=ERzeroToMany;endFill=0;endSize=10;startSize=10;',
    ),
    line('plant', 'shop', 'shape=flexArrow;width=14;endWidth=16;endSize=5;fillColor=#c8e6c9;'),
    line('air', 'bed', 'shape=link;width=5;'),
    line('shop', 'air', 'endArrow=async;endSize=12;strokeOpacity=60;', 'delivery'),
  ].join('')}</root></mxGraphModel></diagram></mxfile>`,
);
