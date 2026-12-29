/** What the stories of the shapes do in the list of them. */
import { expect, waitFor, within } from '@soroe/soroe/test';

import { openFormat, type Steps } from './diagramPanels';

/** Looks for all that an ER diagram is made of. */
export async function findEntities({ canvas, userEvent }: Steps): Promise<void> {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  // The lists of a narrow editor close once it knows its width, before it draws
  await waitFor(() => expect(drawing.querySelectorAll('[data-thing]')).toHaveLength(21));
  // On a phone the list is closed at first
  if (canvas.queryByRole('searchbox', { name: 'Find a shape' }) === null)
    await userEvent.click(canvas.getByRole('button', { name: 'Shapes' }));
  await userEvent.type(
    await canvas.findByRole('searchbox', { name: 'Find a shape' }),
    'ER diagram',
  );
  await waitFor(() =>
    expect(canvas.getByRole('button', { name: 'Identifying relationship' })).toBeVisible(),
  );
}

/** Makes the tail of the speech bubble longer, by its number. */
export async function pullTail({ canvas, canvasElement, userEvent }: Steps): Promise<void> {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  await waitFor(() => expect(canvasElement.querySelectorAll('[data-thing]')).toHaveLength(12));
  drawing.focus();
  await userEvent.keyboard('{Enter}');
  await openFormat(canvas, userEvent);
  const part = within(await canvas.findByRole('region', { name: 'Details of the form' }));
  const tail = part.getByRole('spinbutton', { name: /^Measure of the form/u });
  await userEvent.clear(tail);
  await userEvent.type(tail, '45');
  await waitFor(() => expect(tail).toHaveValue(45));
}

/** Takes the lines between the columns of a table away, by those around it and between its cells. */
export async function lineCells({ canvas, userEvent }: Steps): Promise<void> {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  await waitFor(() => expect(drawing.querySelectorAll('[data-thing]')).toHaveLength(21));
  drawing.focus();
  await userEvent.keyboard('{Enter}');
  await openFormat(canvas, userEvent);
  const part = within(await canvas.findByRole('region', { name: 'Table' }));
  await userEvent.click(part.getByRole('button', { name: 'No lines' }));
  const below = part.getByRole('button', { name: 'Line below' });
  await waitFor(() => expect(below).toHaveAttribute('aria-pressed', 'false'));
  await userEvent.click(below);
  await userEvent.click(part.getByRole('button', { name: 'Same height for the rows' }));
  await waitFor(() => expect(below).toHaveAttribute('aria-pressed', 'true'));
}

/** Looks for a store by the name that one provider has for it. */
export async function findStorage({ canvas, userEvent }: Steps): Promise<void> {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  await waitFor(() => expect(drawing.querySelectorAll('[data-thing]')).toHaveLength(18));
  if (canvas.queryByRole('searchbox', { name: 'Find a shape' }) === null)
    await userEvent.click(canvas.getByRole('button', { name: 'Shapes' }));
  await userEvent.type(await canvas.findByRole('searchbox', { name: 'Find a shape' }), 'cloud');
  await waitFor(() => expect(canvas.getByRole('button', { name: 'Object storage' })).toBeVisible());
}

/** Puts an architecture on the page, finds one more service by its short name, and puts a group around it. */
export async function drawOnAws({ canvas, userEvent }: Steps): Promise<void> {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  // In its first moment the editor has the list open everywhere: a phone gets it closed right after
  const isPhone = window.innerWidth < 600;
  await waitFor(() =>
    expect(canvas.queryAllByRole('searchbox', { name: 'Find a shape' })).toHaveLength(
      isPhone ? 0 : 1,
    ),
  );
  const count = (): number => drawing.querySelectorAll('[data-thing]').length;
  /** On a phone the list closes with everything that is put on the page. */
  const find = async (words: string): Promise<void> => {
    if (canvas.queryByRole('searchbox', { name: 'Find a shape' }) === null)
      await userEvent.click(canvas.getByRole('button', { name: 'Shapes' }));
    const field = await canvas.findByRole('searchbox', { name: 'Find a shape' });
    await userEvent.clear(field);
    await userEvent.type(field, words);
  };
  await find('fargate');
  const plan = await canvas.findByRole(
    'button',
    { name: 'Containers on Fargate' },
    { timeout: 10_000 },
  );
  await userEvent.click(plan);
  await waitFor(() => expect(count()).toBe(14));
  await find('s3');
  await canvas.findByRole('button', { name: 'Amazon S3' });
  // The first that was found, without the mouse
  await userEvent.keyboard('{Enter}');
  await waitFor(() => expect(count()).toBe(15));
  await find('data center');
  await userEvent.click(await canvas.findByRole('button', { name: 'Corporate data center' }));
  await waitFor(() => expect(count()).toBe(16));
}

/** Waits until the logos that the file names are there. */
export async function seeLogos({ canvas }: Steps): Promise<void> {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  await waitFor(() => expect(drawing.querySelectorAll('[data-thing]')).toHaveLength(18));
  // Four in corners, and six of services and what belongs to them
  await waitFor(() => expect(drawing.querySelectorAll('[data-thing] image')).toHaveLength(10), {
    timeout: 10_000,
  });
}
