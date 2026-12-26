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
  const line = drawing.querySelector('.meguri-paper [data-thing="a"]');
  if (line === null) throw new Error('no line');
  const { left, top, width, height } = line.getBoundingClientRect();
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

/** Holds a finger on an ellipse of the list until it is lifted, and lets it go below the others. */
export async function liftByFinger(steps: Steps): Promise<void> {
  const { canvas } = steps;
  const drawing = await openShapes(steps);
  const count = (): number => drawing.querySelectorAll('.meguri-paper [data-thing]').length;
  await waitFor(() => expect(count()).toBe(12));
  const list = within(await canvas.findByRole('complementary', { name: 'Shapes' }));
  const ellipse = await list.findByRole('button', { name: 'Ellipse' });
  const from = ellipse.getBoundingClientRect();
  const { left, bottom, width } = drawing.getBoundingClientRect();
  const touch = (name: string, clientX: number, clientY: number): boolean =>
    ellipse.dispatchEvent(
      new PointerEvent(name, {
        bubbles: true,
        pointerId: 1,
        pointerType: 'touch',
        clientX,
        clientY,
      }),
    );
  touch('pointerdown', from.x + 5, from.y + 5);
  await waitFor(() => expect(ellipse).toHaveAttribute('data-lifted'));
  touch('pointermove', left + width / 2, bottom - 60);
  touch('pointerup', left + width / 2, bottom - 60);
  await waitFor(() => expect(count()).toBe(13));
}
