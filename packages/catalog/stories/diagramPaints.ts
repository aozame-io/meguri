/** What the story of gradients and patterns does. */
import { expect, waitFor, within } from '@soroe/soroe/test';

import { drawnThings } from './diagramKits';
import { showAll, type Steps, unfold } from './diagramPanels';

/** Puts stripes over the last shape. */
export async function addPaint({ canvas, canvasElement, userEvent }: Steps): Promise<void> {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  const last = () => canvasElement.querySelector('[data-thing="last"]');
  await waitFor(() => expect(last()).not.toBeNull());
  drawing.focus();
  await userEvent.keyboard('{Enter}{Tab}{Tab}{Tab}{Tab}{Tab}{Tab}{Tab}');
  await showAll(canvas, userEvent);
  const part = within(await canvas.findByRole('region', { name: 'Paints over the fill' }));
  await waitFor(() => expect(part.queryByRole('group', { name: 'Paint 1' })).toBeNull());
  await userEvent.click(part.getByRole('button', { name: 'Add a paint' }));
  const paint = within(await part.findByRole('group', { name: 'Paint 1' }));
  await expect(paint.getAllByRole('group')).toHaveLength(2);
  await userEvent.selectOptions(paint.getByRole('combobox', { name: 'Kind' }), 'lines');
  // The fields of the other kind come a moment later, and take the place of those that are there
  await waitFor(() => expect(paint.getByRole('spinbutton', { name: /^Gap/u })).toHaveValue(12));
  await userEvent.type(paint.getByRole('spinbutton', { name: /^Angle/u }), '45');
  await expect(paint.queryByRole('group')).toBeNull();
  // How far the panel went by itself depends on when the fields came
  canvas.getByRole('region', { name: 'Paints over the fill' }).scrollIntoView();
}

/** Pulls the light of the sun to its upper left corner, and leaves the handles there. */
export async function pullSun(steps: Steps): Promise<void> {
  const { canvas, canvasElement, userEvent } = steps;
  await drawnThings(8)(steps);
  const drawing = canvas.getByRole('application', { name: 'Drawing' });
  drawing.focus();
  await userEvent.keyboard('{Enter}{Tab}');
  await showAll(canvas, userEvent);
  const part = within(await canvas.findByRole('region', { name: 'Paints over the fill' }));
  await userEvent.click(await part.findByRole('button', { name: 'Pull it on the drawing' }));
  const handle = (name: string): Element => {
    const found = canvasElement.querySelector(
      `[data-blend="${name}"] [pointer-events="all"], [data-blend="${name}"][pointer-events="all"]`,
    );
    if (found === null) throw new Error(`no handle ${name}`);
    return found;
  };
  await waitFor(() => expect(handle('middle')).toBeInTheDocument());
  const { left, top, width, height } = handle('middle').getBoundingClientRect();
  const reach =
    (canvasElement.querySelector('[data-thing="sun"]')?.getBoundingClientRect().width ?? 0) / 5;
  const from = { clientX: left + width / 2, clientY: top + height / 2 };
  const to = { clientX: from.clientX - reach, clientY: from.clientY - reach };
  await userEvent.pointer([
    { keys: '[MouseLeft>]', target: handle('middle'), coords: from },
    { target: drawing, coords: to },
    { keys: '[/MouseLeft]', target: drawing, coords: to },
  ]);
  const across = part.getByRole<HTMLInputElement>('spinbutton', {
    name: /^Middle, from the left/u,
  });
  await waitFor(() => expect(Number(across.value)).toBeLessThan(40));
  canvas.getByRole('region', { name: 'Paints over the fill' }).scrollIntoView();
}

/** Chooses the shape with the smallest pictures side by side, and makes them larger. */
export async function showTiles(steps: Steps): Promise<void> {
  const { canvas, userEvent } = steps;
  await drawnThings(8)(steps);
  canvas.getByRole('application', { name: 'Drawing' }).focus();
  await userEvent.keyboard('{Enter}{Tab}{Tab}{Tab}{Tab}');
  await showAll(canvas, userEvent);
  const part = within(await canvas.findByRole('region', { name: 'Paints over the fill' }));
  const size = await part.findByRole('spinbutton', { name: /^Size of each/u });
  await expect(size).toHaveValue(50);
  await userEvent.selectOptions(part.getByRole('combobox', { name: 'Lies' }), 'whole');
  await waitFor(() => expect(size).not.toBeInTheDocument());
  await userEvent.selectOptions(part.getByRole('combobox', { name: 'Lies' }), 'tile');
  await part.findByRole('spinbutton', { name: /^Size of each/u });
  canvas.getByRole('region', { name: 'Paints over the fill' }).scrollIntoView();
}

/** Draws the line of the last card with ink too, thin at its beginning. */
export async function brushLine(steps: Steps): Promise<void> {
  const { canvas, userEvent } = steps;
  await drawnThings(8)(steps);
  canvas.getByRole('application', { name: 'Drawing' }).focus();
  await userEvent.keyboard('{Enter}{Tab}{Tab}{Tab}{Tab}{Tab}{Tab}{Tab}');
  await showAll(canvas, userEvent);
  // The panel follows the selection a moment later
  await waitFor(() => expect(canvas.getByRole('spinbutton', { name: 'X' })).toHaveValue(445));
  await unfold(canvas, userEvent, 'Line and corners');
  const brush = await canvas.findByRole('combobox', { name: 'Drawn with' });
  await userEvent.selectOptions(brush, 'ink');
  await userEvent.selectOptions(
    canvas.getByRole('combobox', { name: 'Width along the line' }),
    'start',
  );
  await canvas.findByRole('spinbutton', { name: /^Width 2/u });
  await userEvent.click(canvas.getByRole('button', { name: 'Pull it on the drawing' }));
  brush.scrollIntoView();
}

/** Puts a second paint over the line of the last card, and hides the first. */
export async function paintLine(steps: Steps): Promise<void> {
  const { canvas, userEvent } = steps;
  await drawnThings(8)(steps);
  canvas.getByRole('application', { name: 'Drawing' }).focus();
  await userEvent.keyboard('{Enter}{Tab}{Tab}{Tab}{Tab}{Tab}{Tab}{Tab}');
  await showAll(canvas, userEvent);
  const part = within(await canvas.findByRole('region', { name: 'Paints over the line' }));
  await userEvent.click(await part.findByRole('button', { name: 'Add a paint' }));
  await part.findByRole('group', { name: 'Paint 2' });
  await userEvent.click(part.getByRole('button', { name: 'Hide paint 2' }));
  canvas.getByRole('region', { name: 'Paints over the line' }).scrollIntoView();
}
