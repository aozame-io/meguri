/** Two teas on a phone. The one that is pressed grows into a page of its own: what is on both screens has the same name there. */
import { readDrawio, type Diagram } from 'meguri/preact';

const WRAP = 'whiteSpace=wrap;html=1;';
const SCREEN = `container=1;collapsible=0;rounded=1;absoluteArcSize=1;arcSize=24;verticalAlign=top;spacingTop=16;fontStyle=1;fontSize=16;strokeColor=#c4c9d1;${WRAP}`;
const CARD = `container=1;collapsible=0;rounded=1;absoluteArcSize=1;arcSize=16;strokeColor=none;${WRAP}`;
const TITLE = `text;strokeColor=none;fillColor=none;align=left;fontStyle=1;${WRAP}`;
const LEAF = `ellipse;strokeColor=none;${WRAP}`;

type Place = readonly [x: number, y: number, width: number, height: number];
type Cell = { id: string; parent?: string; name?: string; text?: string; style: string; at: Place };
const cell = ({ id, parent = '1', name, text = '', style, at: [x, y, width, height] }: Cell) => {
  const called = name === undefined ? '' : `meguriTitle=${encodeURIComponent(name)};`;
  return `<mxCell id="${id}" value="${text}" style="${style}${called}" vertex="1" parent="${parent}"><mxGeometry x="${String(x)}" y="${String(y)}" width="${String(width)}" height="${String(height)}" as="geometry"/></mxCell>`;
};
const move = (id: string, [from, to]: readonly [string, string]): string =>
  `<mxCell id="${id}" style="html=1;edgeStyle=orthogonalEdgeStyle;meguriPassage=morph 450;meguriEase=both;" edge="1" parent="1" source="${from}" target="${to}"><mxGeometry relative="1" as="geometry"/></mxCell>`;

/** A card with a leaf and a name in it: small in the list, and as large as the page after that. */
const tea = (
  id: string,
  parent: string,
  { name, color, leaf, at }: { name: string; color: string; leaf: string; at: Place },
): string => {
  const isLarge = at[3] > 100;
  return [
    cell({ id, parent, name: `${name} card`, style: `${CARD}fillColor=${color};`, at }),
    cell({
      id: `${id}-leaf`,
      parent: id,
      name: `${name} leaf`,
      style: `${LEAF}fillColor=${leaf};`,
      at: isLarge ? [44, 24, 100, 100] : [14, 14, 36, 36],
    }),
    cell({
      id: `${id}-name`,
      parent: id,
      text: name,
      style: `${TITLE}fontSize=${isLarge ? '24' : '14'};`,
      at: isLarge ? [24, 140, 150, 36] : [64, 14, 120, 36],
    }),
  ].join('');
};
const GREEN = { name: 'Green tea', color: '#e6f2e9', leaf: '#1e7a3c' };
const RED = { name: 'Red tea', color: '#fbe9e4', leaf: '#a13d22' };

export const moving: Diagram = await readDrawio(
  `<mxfile><diagram id="m" name="Teas"><mxGraphModel grid="1"><root><mxCell id="0"/><mxCell id="1" parent="0"/>${[
    cell({ id: 'list', text: 'Teas', style: `${SCREEN}meguriStarts=1;`, at: [40, 40, 220, 476] }),
    tea('green', 'list', { ...GREEN, at: [16, 60, 188, 64] }),
    tea('red', 'list', { ...RED, at: [16, 136, 188, 64] }),
    cell({
      id: 'page',
      text: 'Teas',
      style: `${SCREEN}meguriStarts=1;meguriTitle=Red%20tea;`,
      at: [380, 40, 220, 476],
    }),
    tea('large', 'page', { ...RED, at: [16, 60, 188, 320] }),
    cell({
      id: 'back',
      parent: 'page',
      text: 'All teas',
      style: `${CARD}fillColor=#eef2f9;fontColor=#1f5fbf;fontStyle=1;`,
      at: [16, 408, 188, 44],
    }),
    move('open', ['red', 'page']),
    move('close', ['back', 'list']),
  ].join('')}</root></mxGraphModel></diagram></mxfile>`,
);
