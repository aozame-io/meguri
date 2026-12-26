/** Draws one screen as it becomes another one: the same things on both move, and the others fade. */
import { mark, paint, tidy } from '../canvas/marks';
import { sceneOf, type Scene } from '../draw/scene';
import type { Measure } from '../draw/text';
import type { Passage } from '../passage';
import { between } from './between';
import type { Layer } from './layer';
import type { Prototype } from './moves';
import { pairsOf, screenPage } from './pairing';
import { px } from './sizes';

type Way = {
  /** From the back to the front. The lowest ones become each other. */
  readonly gone: readonly Layer[];
  readonly come: readonly Layer[];
  readonly scene: Scene;
  readonly prototype: Prototype;
  readonly measure: Measure;
};
export type Morph = {
  readonly element: Element;
  /** Draws a part of the way: 0 is the first screen, and 1 the second. */
  readonly draw: (at: number) => void;
  readonly remove: () => void;
};

const SVG = 'http://www.w3.org/2000/svg';

/** Stands for both of them until it is removed. Nothing for another passage, and where one of them is a real screen, which has no things. */
export function morphOn(
  stand: HTMLElement,
  passage: Passage,
  { gone: [from], come: [to], scene, prototype, measure }: Way,
): Morph | undefined {
  if (passage.as !== 'morph' || from === undefined || to === undefined) return undefined;
  if (from.isReal || to.isReal) return undefined;
  const [first, last] = [from, to].map(({ id, scrolledBy }) =>
    screenPage({ scene, screen: id, inside: prototype.inside(id), scrolledBy }, measure),
  );
  if (first === undefined || last === undefined) return undefined;
  const pageAt = between(first, {
    scene: last,
    pairs: pairsOf(first, last, [from.id, to.id]),
  });
  const corner = stand.getBoundingClientRect();
  const [start, end] = [from, to].map(({ frame }) => frame.getBoundingClientRect());
  if (start === undefined || end === undefined) return undefined;
  const svg = stand.ownerDocument.createElementNS(SVG, 'svg');
  svg.setAttribute('class', 'meguri-play-morph');
  stand.append(svg);
  // They stay where they are for the focus and the pointer
  from.frame.style.opacity = '0';
  to.frame.style.opacity = '0';
  let shown: Scene | undefined;
  return {
    element: svg,
    draw(at) {
      const part = (a: number, b: number): number => a + (b - a) * at;
      shown = sceneOf(pageAt(at), { measure, live: true }, shown);
      const { width = 1, height = 1 } = shown.placed.get(to.id)?.box ?? {};
      Object.assign(svg.style, {
        width: px(Math.max(0, part(start.width, end.width))),
        height: px(Math.max(0, part(start.height, end.height))),
        translate: `${px(part(start.x, end.x) - corner.x)} ${px(part(start.y, end.y) - corner.y)}`,
      });
      const viewBox = `0 0 ${String(tidy(width))} ${String(tidy(height))}`;
      paint(
        svg,
        mark('svg', { class: 'meguri-play-morph', viewBox, 'aria-hidden': 'true' }, shown.marks),
      );
    },
    remove() {
      svg.remove();
      to.frame.style.opacity = '';
    },
  };
}
