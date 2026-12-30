/** What the demo begins with: a flowchart made from text, screens that can be tried, and an empty page. */
import {
  diagramFromText,
  newDiagram,
  readDiagram,
  type Diagram,
  type Page,
  type ScreenChoice,
  type Thing,
  ThingId,
  sure,
  CommentId,
} from 'meguri/preact';

import type { Words } from './words';

export type DrawingId = 'flow' | 'screens' | 'empty';
export type Drawings = Readonly<Record<DrawingId, Diagram>>;

type ScreenName = 'shop' | 'checkout' | 'thanks';
const NAMES: readonly ScreenName[] = ['shop', 'checkout', 'thanks'];

const flowText = ({ flowSteps: step }: Words): string => `flowchart LR
  cart[${step.cart}] --> paid{${step.paid}}
  paid -- ${step.no} --> remind[${step.remind}]
  remind --> paid
  paid -- ${step.yes} --> pack
  subgraph shop[${step.shop}]
    stock[(${step.stock})] --> pack[${step.pack}]
    pack --> sent([${step.sent}])
  end`;

/** How the button at the foot of each screen lies in it. */
const BUTTON = { side: 24, height: 64 };

/** Each line begins at the button of its screen, so that the button leads on while the screens are tried. */
function withButtons(things: readonly Thing[]): readonly Thing[] {
  const leading = new Set(things.flatMap((one) => (one.kind === 'line' ? one.from.thing : [])));
  const buttons = things.flatMap((thing): Thing[] => {
    if (thing.kind !== 'shape' || !leading.has(thing.id)) return [];
    const { x, y, width, height } = thing.box;
    const box = {
      x: x + BUTTON.side,
      y: y + height - BUTTON.side - BUTTON.height,
      width: width - 2 * BUTTON.side,
      height: BUTTON.height,
    };
    const look = { ...thing.look, fill: undefined, stroke: undefined };
    return [
      { ...thing, id: sure(ThingId, `${thing.id}-button`), data: undefined, text: [], box, look },
    ];
  });
  const led = things.map((thing): Thing =>
    thing.kind === 'line'
      ? {
          ...thing,
          from: {
            ...thing.from,
            thing: sure(ThingId, `${thing.from.thing ?? ''}-button`),
            at: { x: 1, y: 0.5 },
          },
        }
      : thing,
  );
  return [...led, ...buttons];
}

async function screenFlow(words: Words): Promise<Diagram> {
  const nodes = NAMES.map((id) => ({
    id,
    data: { label: words[id].title, stories: [{ id }] },
  }));
  const moves = [
    ['shop', 'checkout'],
    ['checkout', 'thanks'],
  ] as const;
  const edges = moves.map(([source, target]) => ({
    id: `${source}-${target}`,
    source,
    target,
  }));
  const flow = await readDiagram(JSON.stringify({ title: words.screens, nodes, edges }));
  const comment = {
    id: sure(CommentId, 'address'),
    by: 'Mika',
    at: '2026-12-01T09:00:00.000Z',
    text: words.comment,
    on: sure(ThingId, 'checkout'),
    place: { x: 1, y: 0 },
    replies: [],
  };
  const finished = (page: Page): Page => ({
    ...page,
    things: withButtons(page.things),
    comments: [comment],
  });
  return { ...flow, pages: flow.pages.map(finished) };
}

export async function drawingsIn(words: Words): Promise<Drawings> {
  return {
    flow: diagramFromText(flowText(words)),
    screens: await screenFlow(words),
    empty: newDiagram(),
  };
}

export const screenListIn = (words: Words): readonly ScreenChoice[] =>
  NAMES.map((name) => ({ name, title: words[name].title }));

const add = (tag: string, text: string, style: string): HTMLElement =>
  Object.assign(document.createElement(tag), { textContent: text, style });

/** The screens themselves, as plain HTML. An app would show its real pages. */
export const screensIn =
  (words: Words) =>
  (name: string): HTMLElement | undefined => {
    const known = NAMES.find((one) => one === name);
    if (known === undefined) return undefined;
    const { title, lines, button } = words[known];
    const screen = add(
      'div',
      '',
      'position:relative;height:100%;font:24px system-ui,sans-serif;color:#1c2430;background:#fff',
    );
    screen.append(
      add('p', title, 'margin:0;padding:24px;font-weight:bold;color:#fff;background:#4a4ab8'),
      ...lines.map((line) =>
        add('p', line, 'margin:24px;padding:24px;background:#eeeefa;border-radius:12px'),
      ),
    );
    if (button !== undefined)
      screen.append(
        add(
          'button',
          button,
          `position:absolute;inset:auto ${BUTTON.side}px ${BUTTON.side}px;height:${BUTTON.height}px;font:inherit;color:#fff;background:#4a4ab8;border:0;border-radius:12px`,
        ),
      );
    return screen;
  };
