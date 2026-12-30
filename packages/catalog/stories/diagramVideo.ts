/** What the story of videos does. */
import { expect, waitFor, within } from '@soroe/soroe/test';

import { drawnThings } from './diagramKits';
import type { Steps } from './diagramPanels';
import { listShapes } from './listShapes';
import { BALL } from './sampleVideo';

/** Keeps the window of the browser closed: where nobody can choose in it, it is given up at once, and the field goes with it. */
const hold = (event: Event): void => {
  if (event.target instanceof HTMLInputElement) event.preventDefault();
};

/** Puts another video on the page from a file, and plays the one on the phone. */
export async function playVideo(steps: Steps): Promise<void> {
  const { canvas, canvasElement, userEvent } = steps;
  await drawnThings(4)(steps);
  const file = new File([Uint8Array.fromBase64(BALL)], 'ball.webm', { type: 'video/webm' });
  await listShapes({ canvas, userEvent });
  document.addEventListener('click', hold);
  await userEvent.click(canvas.getByRole('button', { name: 'Picture or video from a file' }));
  document.removeEventListener('click', hold);
  const field = document.querySelector<HTMLInputElement>(
    'body > input[type="file"][accept*="webm"]',
  );
  if (field === null) throw new Error('no field for files');
  await userEvent.upload(field, file);
  await drawnThings(5)(steps);
  await waitFor(() =>
    expect(canvasElement.querySelectorAll('[data-part="film"]').length).toBeGreaterThan(0),
  );
  await userEvent.click(canvas.getByRole('button', { name: 'Undo' }));
  await drawnThings(4)(steps);
  await userEvent.click(canvas.getByRole('button', { name: 'Try the screens' }));
  const window = await canvas.findByRole('dialog', { name: 'Try the screens' });
  const press = await within(window).findByRole('button', { name: 'The ball' });
  const video = window.querySelector('video');
  if (video === null) throw new Error('no video');
  await expect(video.paused).toBe(true);
  await userEvent.click(press);
  await waitFor(() => expect(video.currentTime).toBeGreaterThan(0));
  await userEvent.click(press);
  await waitFor(() => expect(video.paused).toBe(true));
  await userEvent.click(within(window).getByRole('button', { name: 'Close' }));
  await userEvent.click(await canvas.findByTitle('File'));
  await userEvent.click(await canvas.findByRole('menuitem', { name: 'Present the pages' }));
  const show = await canvas.findByRole('dialog', { name: 'Present the pages' });
  await waitFor(() => expect(show.querySelector('video')?.currentTime).toBeGreaterThan(0));
  await userEvent.click(within(show).getByRole('button', { name: 'End' }));
}
