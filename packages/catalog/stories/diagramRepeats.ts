/** What the stories of shapes do that are drawn again and again, or turned in space. */
import { expect, waitFor } from '@soroe/soroe/test';

import { drawnThings } from './diagramKits';
import { unfold, type Steps } from './diagramPanels';

/** Draws the petal around a ring, and has twelve of them. */
export async function repeatPetal(steps: Steps): Promise<void> {
  const { canvas, userEvent } = steps;
  await drawnThings(5)(steps);
  const drawing = canvas.getByRole('application', { name: 'Drawing' });
  drawing.focus();
  await userEvent.keyboard('{Enter}');
  await unfold(canvas, userEvent, 'Repeat');
  await userEvent.selectOptions(canvas.getByRole('combobox', { name: 'Drawn' }), 'ring');
  const give = async (name: RegExp, value: string): Promise<void> => {
    const field = await canvas.findByRole('spinbutton', { name });
    await userEvent.clear(field);
    await userEvent.type(field, value);
    await waitFor(() => expect(field).toHaveValue(Number(value)));
  };
  await give(/^How many in the ring/u, '12');
  await give(/^Radius of the ring/u, '80');
  await waitFor(() =>
    expect(drawing.querySelectorAll('[data-thing="petal"] use')).toHaveLength(11),
  );
}
/** Lets the first card lean back as well, first by a number and then by its handle. */
export async function leanBack(steps: Steps): Promise<void> {
  const { canvas, userEvent } = steps;
  await drawnThings(12)(steps);
  const drawing = canvas.getByRole('application', { name: 'Drawing' });
  drawing.focus();
  await userEvent.keyboard('{Enter}');
  await unfold(canvas, userEvent, '3D');
  const field = await canvas.findByRole('spinbutton', { name: /^Tip back/u });
  await userEvent.clear(field);
  await userEvent.type(field, '30');
  await waitFor(() => expect(field).toHaveValue(30));
  await canvas.findByRole('spinbutton', { name: /^Seen from/u });
  const ball = drawing.querySelector('[data-lean] > rect');
  if (ball === null) throw new Error('nothing to turn it by');
  const { x, y, width, height } = ball.getBoundingClientRect();
  const at = { clientX: x + width / 2, clientY: y + height / 2 };
  await userEvent.pointer([
    { keys: '[MouseLeft>]', target: ball, coords: at },
    // The handle itself is gone while it is dragged
    { target: drawing, coords: { clientX: at.clientX - 30, clientY: at.clientY + 20 } },
    { keys: '[/MouseLeft]', target: drawing },
  ]);
  await waitFor(() => expect(field).toHaveValue(20));
}
