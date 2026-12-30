/** What the story of painted lines between shapes does. */
import { expect, waitFor, within } from '@soroe/soroe/test';

import { openFormat, type Steps } from './diagramPanels';

/** Paints the last line too: a new gradient goes along it. */
export async function paintWay({ canvas, canvasElement, userEvent }: Steps): Promise<void> {
  await canvas.findByRole('application', { name: 'Drawing' });
  const line = () => canvasElement.querySelector('[data-thing="thin"]');
  await waitFor(() => expect(line()).not.toBeNull(), { timeout: 5000 });
  const [path] = line()?.querySelectorAll('path') ?? [];
  if (path === undefined) throw new Error('no line');
  await userEvent.click(path);
  await openFormat(canvas, userEvent);
  const part = within(await canvas.findByRole('region', { name: 'Paints over the line' }));
  await userEvent.click(part.getByRole('button', { name: 'Add a paint' }));
  await waitFor(() => expect(line()?.querySelector('clipPath')).not.toBeNull());
  await expect(await part.findByRole('spinbutton', { name: /Angle/u })).toHaveValue(90);
  await userEvent.click(await part.findByRole('button', { name: 'Pull it on the drawing' }));
  await waitFor(() =>
    expect(canvasElement.querySelectorAll('[data-blend]').length).toBeGreaterThan(2),
  );
}
