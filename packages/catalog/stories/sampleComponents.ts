/** Components, for the diagram editor: a button with two variants, a card with a copy of the button, and copies of the card. */
import { readDrawio, type Diagram } from 'meguri/preact';

const WRAP = 'whiteSpace=wrap;html=1;';
const TEXT = `text;fillColor=none;strokeColor=none;align=left;spacing=0;${WRAP}`;
const BUTTON = `rounded=0;fontStyle=1;fillColor=#1f5fbf;strokeColor=#1f5fbf;fontColor=#ffffff;${WRAP}`;
const SOLD = `rounded=0;fillColor=#e8eaed;strokeColor=#c4c9d1;fontColor=#4a5160;${WRAP}`;
const VARIANT = 'meguriComponent=1;meguriName=Button;meguriSet=button;';
const CARD = `rounded=1;arcSize=6;container=1;collapsible=0;strokeColor=#c4c9d1;${WRAP}`;

const cell = (
  [id, parent]: readonly [string, string],
  text: string,
  style: string,
  [x, y, width, height]: readonly [number, number, number, number],
): string =>
  `<mxCell id="${id}" value="${text}" style="${style}" vertex="1" parent="${parent}"><mxGeometry x="${String(x)}" y="${String(y)}" width="${String(width)}" height="${String(height)}" as="geometry"/></mxCell>`;

/** The card itself, or a copy of it: what it is a copy of is written with each of its parts. */
function cardAt(id: string, x: number, [title, price]: readonly [string, string]): string {
  const isMain = id === 'card';
  const of = (part: string): string => (isMain ? '' : `meguriCopyOf=${part};`);
  const own = isMain ? 'meguriComponent=1;meguriName=Product;' : of('card');
  const buy = isMain ? 'meguriCopyOf=buy;' : of('card-buy');
  return [
    cell([id, '1'], '', `${CARD}${own}`, [x, 140, 200, 140]),
    cell(
      [`${id}-title`, id],
      title,
      `${TEXT}fontSize=16;fontStyle=1;${of('card-title')}`,
      [16, 16, 168, 24],
    ),
    cell(
      [`${id}-price`, id],
      price,
      `${TEXT}fontSize=14;fontColor=#4a5160;${of('card-price')}`,
      [16, 48, 168, 20],
    ),
    cell([`${id}-buy`, id], 'Buy', `${BUTTON}${buy}`, [16, 88, 96, 36]),
  ].join('');
}

export const products: Diagram = await readDrawio(
  `<mxfile><diagram id="p" name="Products"><mxGraphModel grid="1"><root><mxCell id="0"/><mxCell id="1" parent="0"/>${[
    cell(['buy', '1'], 'Buy', `${BUTTON}${VARIANT}meguriKind=Default;`, [40, 60, 96, 36]),
    cell(['sold', '1'], 'Sold out', `${SOLD}${VARIANT}meguriKind=Sold%20out;`, [156, 60, 96, 36]),
    cardAt('card', 40, ['Teapot', '4,800 yen']),
    cardAt('cup', 280, ['Cup', '1,200 yen']),
    cardAt('tray', 520, ['Tray', '3,600 yen']),
  ].join('')}</root></mxGraphModel></diagram></mxfile>`,
);
