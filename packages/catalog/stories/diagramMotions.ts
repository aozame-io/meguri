/** What the story of motions does. */
import { expect, fireEvent, waitFor, within } from '@soroe/soroe/test';

import { drawnThings } from './diagramKits';
import type { Steps } from './diagramPanels';

/** Opens the timeline, lets it play, goes to a time and moves a key of the title there. */
export async function editTimes(steps: Steps): Promise<void> {
  const { canvas, canvasElement, userEvent } = steps;
  await drawnThings(5)(steps);
  const title = (): Element => {
    const found = canvasElement.querySelector('[data-thing="title"]');
    if (found === null) throw new Error('no title');
    return found;
  };
  await userEvent.click(title());
  // On a phone the panel is closed at first
  if (canvas.queryByRole('complementary', { name: 'Format' }) === null)
    await userEvent.click(canvas.getByRole('button', { name: 'Format' }));
  await userEvent.click(await canvas.findByRole('button', { name: 'Edit the times…' }));
  const times = within(await canvas.findByRole('region', { name: 'Timeline' }));
  await userEvent.click(times.getByRole('button', { name: 'Play the motions' }));
  const slider = times.getByRole<HTMLInputElement>('slider', { name: 'Time' });
  await waitFor(() => expect(Number(slider.value)).toBeGreaterThan(100));
  await userEvent.click(times.getByRole('button', { name: 'Pause the motions' }));
  times.getByRole('button', { name: 'Down 0 at 1.20 s' }).focus();
  await userEvent.keyboard('{ArrowRight}{ArrowRight}');
  await expect(await times.findByRole('button', { name: 'Down 0 at 1.30 s' })).toHaveFocus();
  await fireEvent.input(slider, { target: { value: '900' } });
  await waitFor(() => expect(times.getByRole('status')).toHaveTextContent('0.90 s'));
}
