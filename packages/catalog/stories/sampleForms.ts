/** Shapes that have measures of their own, and texts in different places, for the diagram editor. */
import { readDrawio, type Diagram } from 'meguri/preact';

const BLUE = 'fillColor=#dae8fc;strokeColor=#6c8ebf;';
const GREEN = 'fillColor=#d5e8d4;strokeColor=#82b366;';
const YELLOW = 'fillColor=#fff2cc;strokeColor=#d6b656;';
const SHAPES: readonly (readonly [text: string, style: string])[] = [
  ['Speech bubble', `shape=callout;size=30;position=0.4;position2=0.3;base=24;${BLUE}`],
  ['Arrow', `shape=singleArrow;arrowSize=0.3;arrowWidth=0.5;${GREEN}`],
  ['Cylinder', `shape=cylinder3;size=14;boundedLbl=1;${YELLOW}`],
  ['Folder', `shape=folder;tabWidth=50;tabHeight=16;tabPosition=left;${YELLOW}`],
  ['Card', `shape=card;size=24;${BLUE}`],
  ['Cube', `shape=cube;size=18;${GREEN}`],
  ['Glass shine', `rounded=1;glass=1;${GREEN}`],
  ['Second edge', `rhombus;double=1;${YELLOW}`],
  ['Radius', `rounded=1;absoluteArcSize=1;arcSize=40;${BLUE}`],
  ['Below', `ellipse;verticalLabelPosition=bottom;verticalAlign=top;${YELLOW}`],
  ['Upwards', `horizontal=0;${BLUE}`],
  ['Framed', `labelBackgroundColor=#ffffff;labelBorderColor=#82b366;${GREEN}`],
];
const cells = SHAPES.map(
  ([text, style], i) =>
    `<mxCell id="s${String(i)}" value="${text}" style="html=1;whiteSpace=wrap;${style}" vertex="1" parent="1"><mxGeometry x="${String((i % 3) * 180)}" y="${String(Math.floor(i / 3) * 130)}" width="130" height="80" as="geometry"/></mxCell>`,
).join('');

export const forms: Diagram = await readDrawio(
  `<mxfile><diagram id="f" name="Forms"><mxGraphModel grid="1"><root><mxCell id="0"/><mxCell id="1" parent="0"/>${cells}</root></mxGraphModel></diagram></mxfile>`,
);
