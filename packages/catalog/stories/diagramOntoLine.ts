/** What the story of putting a shape onto a line does. */
import { expect, waitFor, within } from '@soroe/soroe/test';

import type { Steps } from './diagramPanels';
import { openShapes } from './diagramStart';

/** Drags a diamond from the list onto the first line, and joins an ellipse with it. */
export async function putBetween(steps: Steps): Promise<void> {
  const { canvas, userEvent } = steps;
  const drawing = await openShapes(steps);
  const count = (): number => drawing.querySelectorAll('.meguri-paper [data-thing]').length;
  await waitFor(() => expect(count()).toBe(12));
  const line = Array.from(drawing.querySelectorAll('.meguri-paper [data-thing]'), (one) => ({
    one,
    box: one.getBoundingClientRect(),
  })).find(({ one, box }) => one.textContent === '' && box.width < 30);
  if (line === undefined) throw new Error('no line');
  const { left, top, width, height } = line.box;
  const coords = { clientX: left + width / 2, clientY: top + height / 2 };
  const list = within(await canvas.findByRole('complementary', { name: 'Shapes' }));
  const diamond = await list.findByRole('button', { name: 'Diamond' });
  const from = diamond.getBoundingClientRect();
  await userEvent.pointer([
    { keys: '[MouseLeft>]', target: diamond, coords: { clientX: from.x + 5, clientY: from.y + 5 } },
    { target: drawing, coords },
    { keys: '[/MouseLeft]', target: drawing, coords },
  ]);
  await waitFor(() => expect(count()).toBe(14));
  await openShapes(steps);
  await userEvent.keyboard('{Alt>}');
  await userEvent.click(await canvas.findByRole('button', { name: 'Ellipse' }));
  await userEvent.keyboard('{/Alt}');
  await waitFor(() => expect(count()).toBe(16));
}
