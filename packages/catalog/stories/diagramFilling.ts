import { expect, waitFor } from '@soroe/soroe/test';

import { openFormat, unfold, type Steps } from './diagramPanels';

type Place = readonly [number, number];
/** Draws three round forms that lie on each other, and gives a way to go over the drawing from its middle. */
async function drawRounds({ canvas, userEvent }: Steps) {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  await openFormat(canvas, userEvent);
  const over = async (...places: Place[]): Promise<void> => {
    // Each time: where there is little room, the panel still takes some of it
    const { left, top, width, height } = drawing.getBoundingClientRect();
    const at = ([x, y]: Place) => ({
      target: drawing,
      coords: { clientX: left + width / 2 + x, clientY: top + height / 2 + y },
    });
    const [first, last] = [places[0], places.at(-1)];
    if (first === undefined || last === undefined) return;
    await userEvent.pointer([
      { keys: '[MouseLeft>]', ...at(first) },
      ...places.slice(1).map(at),
      { keys: '[/MouseLeft]', ...at(last) },
    ]);
  };
  const round = async (x: number, y: number): Promise<void> => {
    drawing.focus();
    await userEvent.keyboard('{Escape}o');
    await over([x, y], [x + 60, y + 60], [x + 120, y + 120]);
  };
  await round(-100, -20);
  await round(-20, -20);
  await round(-60, -90);
  await waitFor(() => expect(drawing.querySelectorAll('[data-thing]')).toHaveLength(3));
  drawing.focus();
  return { drawing, over };
}

/** Fills the places where the round forms lie on each other. */
export async function fillBetween(steps: Steps): Promise<void> {
  const { canvas, userEvent } = steps;
  const { drawing, over } = await drawRounds(steps);
  await userEvent.keyboard('{Control>}a{/Control}');
  await userEvent.click(await canvas.findByRole('checkbox', { name: 'Fill' }));
  drawing.focus();
  await userEvent.keyboard('{Escape}{Shift>}B{/Shift}');
  await canvas.findByRole('button', { name: /^Color to fill with/u });
  await over([-35, 0]);
  await over([35, 0]);
  await over([0, 70]);
  await waitFor(() => expect(drawing.querySelectorAll('[data-thing]')).toHaveLength(6));
}

/** Joins two of the round forms with one stroke, up to the third. */
export async function buildForms(steps: Steps): Promise<void> {
  const { canvas, userEvent } = steps;
  const { drawing, over } = await drawRounds(steps);
  await userEvent.keyboard('{Control>}a{/Control}');
  await unfold(canvas, userEvent, 'Make one shape');
  await userEvent.click(await canvas.findByRole('button', { name: 'Build by drawing over' }));
  await over([-80, 60], [0, 75], [80, 60]);
  await waitFor(() => expect(drawing.querySelectorAll('[data-thing]')).toHaveLength(2));
  await canvas.findByText(/^Draw over the pieces/u);
}
