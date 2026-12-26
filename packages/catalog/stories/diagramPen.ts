import { expect, waitFor } from '@soroe/soroe/test';

import { drawnThings } from './diagramKits';
import { openFormat, type Steps } from './diagramPanels';

/** Shows the points of the cup with the keyboard, and chooses the first of them. */
export async function shapeCup(steps: Steps): Promise<void> {
  const { canvas, userEvent } = steps;
  await drawnThings(6)(steps);
  const drawing = canvas.getByRole('application', { name: 'Drawing' });
  drawing.focus();
  // The saucer and the handle lie behind the cup
  await userEvent.keyboard('{Enter}{Tab}{Tab}{Enter}');
  await waitFor(() => expect(drawing.querySelectorAll('[data-knot]')).toHaveLength(4));
  await userEvent.keyboard('{Tab}');
  await waitFor(() => expect(drawing.querySelectorAll('[data-pull]').length).toBeGreaterThan(0));
}

/** Lets the leaf grow, and makes a shape of the line on it. */
export async function formLine(steps: Steps): Promise<void> {
  const { canvas, userEvent } = steps;
  await drawnThings(2)(steps);
  const drawing = canvas.getByRole('application', { name: 'Drawing' });
  await openFormat(canvas, userEvent);
  drawing.focus();
  await userEvent.keyboard('{Enter}');
  const wide = await canvas.findByRole('spinbutton', { name: 'Width' });
  await waitFor(() => expect(wide).toHaveValue(260));
  const grow = await canvas.findByRole('button', { name: 'Grow' });
  await userEvent.click(grow);
  await userEvent.click(grow);
  await waitFor(() => expect(wide).not.toHaveValue(260));
  drawing.focus();
  await userEvent.keyboard('{Tab}');
  await waitFor(() => expect(canvas.queryByRole('button', { name: 'Grow' })).toBeNull());
  await userEvent.click(canvas.getByRole('button', { name: 'Make the line a shape' }));
  // It is closed now, so it can grow
  await canvas.findByRole('button', { name: 'Grow' });
}

/** Draws a ring around the third box, not as round as a compass would. */
export async function ringShape({ canvas, userEvent }: Steps): Promise<void> {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  await waitFor(() => expect(drawing.querySelectorAll('[data-thing]')).toHaveLength(9));
  await userEvent.click(canvas.getByRole('button', { name: 'Freehand' }));
  const box = [...drawing.querySelectorAll('[data-thing]')].at(-4);
  if (box === undefined) throw new Error('no box');
  const { left, top, width, height } = box.getBoundingClientRect();
  const ring = Array.from({ length: 49 }, (_, i) => {
    const turn = (i / 48) * 2 * Math.PI - 2;
    const wide = 0.78 + 0.03 * Math.sin(3 * turn);
    return {
      clientX: left + width * (0.5 + wide * Math.cos(turn)),
      clientY: top + height * (0.5 + 1.1 * wide * Math.sin(turn)),
    };
  });
  const [first, ...rest] = ring;
  if (first === undefined) return;
  await userEvent.pointer([
    { keys: '[MouseLeft>]', target: drawing, coords: first },
    ...rest.map((coords) => ({ target: drawing, coords })),
    { keys: '[/MouseLeft]', target: drawing, coords: first },
  ]);
  await waitFor(() => expect(drawing.querySelectorAll('[data-thing]')).toHaveLength(10));
  drawing.focus();
  await userEvent.keyboard('{Escape}');
}
