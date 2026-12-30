/** What the story of a line that draws itself does. */
import { expect, fireEvent, waitFor, within } from '@soroe/soroe/test';

import { openFormat, unfold, type Steps } from './diagramPanels';

/** Lets the line draw itself, and goes to the middle of that. */
export async function drawLine({ canvas, canvasElement, userEvent }: Steps): Promise<void> {
  await canvas.findByRole('application', { name: 'Drawing' });
  const line = () => canvasElement.querySelector('[data-thing="way"]');
  await waitFor(() => expect(line()).not.toBeNull(), { timeout: 5000 });
  const whole = line()?.innerHTML;
  const [path] = line()?.querySelectorAll('path') ?? [];
  if (path === undefined) throw new Error('no line');
  await userEvent.click(path);
  await openFormat(canvas, userEvent);
  await unfold(canvas, userEvent, 'Motion');
  await userEvent.selectOptions(canvas.getByRole('combobox', { name: 'Moves' }), 'draw');
  await userEvent.click(canvas.getByRole('button', { name: 'Edit the times…' }));
  const times = within(await canvas.findByRole('region', { name: 'Timeline' }));
  await fireEvent.input(times.getByRole('slider', { name: 'Time' }), { target: { value: '1100' } });
  await waitFor(() => expect(line()?.innerHTML).not.toBe(whole));
}
