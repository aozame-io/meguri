/** Asks which way it goes on where several lines begin at one place, such as “it worked” and “it did not”. */
import type { Box } from '../canvas/geometry';
import { px } from './sizes';

type Asked = {
  readonly ways: readonly { readonly label: string; readonly take: () => void }[];
  /** The place that was pressed, on the screen. */
  readonly box: Box;
  /** Where the focus goes when none is taken. */
  readonly back: HTMLElement | undefined;
};
const LIST = 'meguri-play-ways';

export function askWay(frame: HTMLElement, { ways, box, back }: Asked): void {
  frame.querySelector(`.${LIST}`)?.remove();
  const page = frame.ownerDocument;
  const stop = new AbortController();
  const { signal } = stop;
  const list = page.createElement('div');
  list.className = LIST;
  list.setAttribute('role', 'group');
  const close = (): void => {
    stop.abort();
    list.remove();
  };
  const buttons = ways.map(({ label, take }) => {
    const button = page.createElement('button');
    button.type = 'button';
    button.className = 'meguri-play-way';
    button.textContent = label;
    button.addEventListener('click', () => {
      close();
      take();
    });
    return button;
  });
  list.append(...buttons);
  frame.append(list);
  // Below what was pressed, or above that where there is no room, and never over the edge
  const [wide, high] = [frame.clientWidth, frame.clientHeight];
  const below = box.y + box.height + 4;
  const top = below + list.offsetHeight <= high ? below : box.y - list.offsetHeight - 4;
  const left = Math.min(box.x, wide - list.offsetWidth);
  list.style.translate = `${px(Math.max(0, left))} ${px(Math.max(0, top))}`;
  buttons[0]?.focus({ preventScroll: true });
  list.addEventListener(
    'keydown',
    (event) => {
      if (event.key !== 'Escape') return;
      // Not for the window around it
      event.preventDefault();
      event.stopPropagation();
      close();
      back?.focus({ preventScroll: true });
    },
    { signal },
  );
  page.addEventListener(
    'pointerdown',
    ({ target }) => {
      if (!(target instanceof Node && list.contains(target))) close();
    },
    { signal, capture: true },
  );
}
