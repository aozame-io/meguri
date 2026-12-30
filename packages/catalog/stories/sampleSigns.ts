/** Texts that are written down and from the right, for the diagram editor. */
import { readDrawio } from 'meguri/preact';

type Box = readonly [x: number, y: number, width: number, height: number];
const sign = (id: string, value: string, style: string, [x, y, width, height]: Box): string =>
  `<mxCell id="${id}" value="${value}" style="html=1;whiteSpace=wrap;fontSize=16;spacing=8;${style}" vertex="1" parent="1"><mxGeometry x="${String(x)}" y="${String(y)}" width="${String(width)}" height="${String(height)}" as="geometry"/></mxCell>`;

export const signs = await readDrawio(
  `<mxfile><diagram id="s" name="Signs"><mxGraphModel grid="1"><root><mxCell id="0"/><mxCell id="1" parent="0"/>${[
    sign(
      'tea',
      '本日のお茶は、&lt;b&gt;「煎茶」&lt;/b&gt;と「ほうじ茶」です。Cafe で、ゆっくりどうぞ。',
      'textDirection=vertical-rl;verticalAlign=top;align=right;fillColor=#e8f5e9;',
      [40, 40, 130, 220],
    ),
    sign(
      'way',
      '入口はこちら',
      'textDirection=vertical-rl;fontStyle=1;fillColor=#1b5e20;fontColor=#ffffff;',
      [200, 40, 50, 220],
    ),
    sign(
      'left',
      '一行目&lt;br&gt;二行目&lt;br&gt;三行目',
      'textDirection=vertical-lr;verticalAlign=top;align=left;fillColor=#fff8e1;',
      [280, 40, 110, 100],
    ),
    sign(
      'arabic',
      'مرحبا بكم في المقهى (Tokyo).',
      'textDirection=rtl;align=right;fillColor=#e3f2fd;',
      [280, 160, 200, 100],
    ),
  ].join('')}</root></mxGraphModel></diagram></mxfile>`,
);
