/** Components that do something while the screens are tried: a switch that a press turns, and a button under the pointer. */
import { readDrawio, type Diagram } from 'meguri/preact';

const WRAP = 'whiteSpace=wrap;html=1;';
const TEXT = `text;fillColor=none;strokeColor=none;align=left;spacing=0;fontSize=14;${WRAP}`;
const SCREEN = `rounded=1;arcSize=6;verticalAlign=top;spacingTop=16;fontStyle=1;fontSize=16;strokeColor=#c4c9d1;${WRAP}`;
const SWITCH = `rounded=1;arcSize=50;container=1;collapsible=0;${WRAP}`;
const KNOB = `ellipse;fillColor=#ffffff;strokeColor=none;${WRAP}`;
const BUTTON = `rounded=1;arcSize=20;fontStyle=1;fontColor=#ffffff;${WRAP}`;
const [GRAY, GREEN, BLUE, DARK] = ['#6b7280', '#15803d', '#1f5fbf', '#163f80'].map(
  (color) => `fillColor=${color};strokeColor=${color};`,
);

type Place = readonly [x: number, y: number, width: number, height: number];
const cell = (
  [id, parent]: readonly [string, string],
  text: string,
  style: string,
  [x, y, width, height]: Place,
): string =>
  `<mxCell id="${id}" value="${text}" style="${style}" vertex="1" parent="${parent}"><mxGeometry x="${String(x)}" y="${String(y)}" width="${String(width)}" height="${String(height)}" as="geometry"/></mxCell>`;
const variantOf = (name: string, kind: string): string =>
  `meguriComponent=1;meguriName=${name};meguriSet=${name};meguriKind=${kind};`;

const switchAt = (id: string, y: number): string =>
  cell([id, '1'], '', `${SWITCH}${GRAY ?? ''}meguriCopyOf=off;`, [412, y, 48, 28]) +
  cell([`${id}-knob`, id], '', `${KNOB}meguriCopyOf=off-knob;`, [4, 4, 20, 20]);

export const settings: Diagram = await readDrawio(
  `<mxfile><diagram id="p" name="Settings"><mxGraphModel grid="1"><root><mxCell id="0"/><mxCell id="1" parent="0"/>${[
    cell(
      ['off', '1'],
      '',
      `${SWITCH}${GRAY ?? ''}${variantOf('Switch', 'Off')}meguriPress=on;`,
      [40, 60, 48, 28],
    ),
    cell(['off-knob', 'off'], '', KNOB, [4, 4, 20, 20]),
    cell(
      ['on', '1'],
      '',
      `${SWITCH}${GREEN ?? ''}${variantOf('Switch', 'On')}meguriPress=off;`,
      [40, 108, 48, 28],
    ),
    cell(['on-knob', 'on'], '', `${KNOB}meguriRole=off-knob;`, [24, 4, 20, 20]),
    cell(
      ['save', '1'],
      'Save',
      `${BUTTON}${BLUE ?? ''}${variantOf('Button', 'Default')}meguriHover=near;`,
      [40, 176, 96, 36],
    ),
    cell(
      ['near', '1'],
      'Save',
      `${BUTTON}${DARK ?? ''}${variantOf('Button', 'Hover')}`,
      [40, 232, 96, 36],
    ),
    cell(['settings', '1'], 'Settings', SCREEN, [220, 40, 260, 260]),
    cell(['mail-label', '1'], 'News by mail', TEXT, [240, 104, 160, 20]),
    switchAt('mail', 100),
    cell(['sound-label', '1'], 'Sounds', TEXT, [240, 152, 160, 20]),
    switchAt('sound', 148),
    cell(['go', '1'], 'Save', `${BUTTON}${BLUE ?? ''}meguriCopyOf=save;`, [240, 240, 220, 36]),
    cell(['saved', '1'], 'Saved', SCREEN, [580, 40, 260, 260]),
    '<mxCell id="next" style="html=1;" edge="1" parent="1" source="go" target="saved"><mxGeometry relative="1" as="geometry"/></mxCell>',
  ].join('')}</root></mxGraphModel></diagram></mxfile>`,
);
