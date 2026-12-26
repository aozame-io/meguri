/** A small catalog of components, for the diagram editor. An app would open a published one with `openCatalog`. */
import {
  readDiagram,
  type Catalog,
  type Diagram,
  type PartDetails,
  type Props,
} from 'meguri/preact';

const ADDRESS = 'https://parts.example/';
const TONES: Readonly<Record<string, string>> = {
  primary: 'color:#fff;background:#1f5fbf',
  plain: 'color:#1c2430;background:#e6ebf2',
  danger: 'color:#fff;background:#b3261e',
};
const add = (tag: string, style: string): HTMLElement =>
  Object.assign(document.createElement(tag), { style });

const BUTTON: Props = { label: 'Add to cart', tone: 'primary', disabled: false };
const NOTE: Props = { text: 'Your order is on its way.' };
const button: PartDetails = {
  name: 'Button',
  imports: ["import { Button } from '@shop/ui';"],
  props: [
    { name: 'label', kind: 'text', options: [] },
    { name: 'tone', kind: 'choice', options: Object.keys(TONES), standard: 'primary' },
    { name: 'disabled', kind: 'boolean', options: [], standard: false },
  ],
  stories: new Map([
    [
      'button--default',
      { given: BUTTON, snippet: '<Button label="Add to cart" tone="primary" disabled={false} />' },
    ],
  ]),
};
const note: PartDetails = {
  name: 'Note',
  imports: ["import { Note } from '@shop/ui';"],
  props: [{ name: 'text', kind: 'text', options: [] }],
  stories: new Map([
    ['note--default', { given: NOTE, snippet: '<Note text="Your order is on its way." />' }],
  ]),
};

const drawn: Readonly<Record<string, (place: HTMLElement, set: Props) => void>> = {
  'button--default'(place, set) {
    const { label, tone, disabled } = { ...BUTTON, ...set };
    const made = add(
      'button',
      `font:16px sans-serif;padding:12px 24px;border:0;border-radius:8px;${TONES[String(tone)] ?? ''}`,
    );
    made.textContent = String(label);
    made.toggleAttribute('disabled', disabled === true);
    place.replaceChildren(made);
  },
  'note--default'(place, set) {
    const { text } = { ...NOTE, ...set };
    const made = add(
      'p',
      'margin:0;font:16px sans-serif;padding:16px;border-radius:8px;color:#1c2430;background:#fff4d6',
    );
    made.textContent = String(text);
    place.replaceChildren(made);
  },
};

export const catalog: Catalog = {
  address: ADDRESS,
  name: 'Shop parts',
  takesAll: true,
  parts: [
    {
      id: 'button',
      name: 'Button',
      group: '',
      about: 'Starts an action.',
      stories: [{ id: 'button--default', name: 'Default' }],
    },
    {
      id: 'note',
      name: 'Note',
      group: '',
      about: 'Says something in a frame.',
      stories: [{ id: 'note--default', name: 'Default' }],
    },
  ],
  details: (part) => Promise.resolve(part === 'button' ? button : note),
  show(story, props) {
    const draw = drawn[story];
    if (draw === undefined) return undefined;
    const element = add('div', 'display:grid;place-items:center;background:#fff');
    draw(element, props);
    return {
      element,
      set(now) {
        draw(element, now);
      },
    };
  },
};

const part = (id: string, screen: string, y: number, props: Props): object => ({
  kind: 'shape',
  id,
  parent: 'layer',
  shape: 'rectangle',
  text: id,
  box: [80, y, 280, 80],
  look: { fill: '#ffffff', stroke: '#8a94a6', dash: [4, 4] },
  data: [
    ['screen', screen],
    ['catalog', ADDRESS],
    ['props', JSON.stringify(props)],
  ],
});
export const orderSent: Diagram = await readDiagram(
  JSON.stringify({
    type: 'meguri',
    version: 1,
    pages: [
      {
        id: 'sent',
        name: 'Page 1',
        things: [
          { kind: 'layer', id: 'layer' },
          part('note', 'note--default', 60, {}),
          part('button', 'button--default', 160, { label: 'Back to the shop', tone: 'plain' }),
        ],
      },
    ],
  }),
);
