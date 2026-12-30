/** What the stories of a file of Markdown do. */
import { expect, waitFor, within } from '@soroe/soroe/test';

import type { Steps } from './diagramPanels';

/** Goes on after the first paragraph with two more, and leaves the last one open. */
export async function writeBlock({ canvas, userEvent }: Steps): Promise<void> {
  const page = within(await canvas.findByRole('article'));
  await page.findByRole('img', { name: 'Steps' });
  await userEvent.click(await page.findByText('Everyone can start this.'));
  const field = () => page.getByRole<HTMLTextAreaElement>('textbox');
  await waitFor(() => expect(field()).toHaveFocus());
  await userEvent.keyboard(
    '{Control>}{End}{/Control}{Enter}Say it in **one line**.{Enter}Then ask Bo.',
  );
  await waitFor(() => expect(field().value).toBe('Then ask Bo.'));
  await page.findByText('one line');
}

/** Opens the diagram of the text on its page, to draw on it. */
export async function drawBlock({ canvas, userEvent }: Steps): Promise<void> {
  const page = within(await canvas.findByRole('article'));
  const [first] = await page.findAllByRole('button', { name: 'Edit the diagram' });
  if (first !== undefined) await userEvent.click(first);
  const pages = within(await canvas.findByRole('navigation', { name: 'Pages' }));
  await pages.findByRole('button', { name: 'Steps' });
  await waitFor(() => expect(canvas.queryByRole('article')).toBeNull());
}

/** Until the text is there: what draws it is loaded when it is first shown. */
export async function readDocument({ canvas }: Steps): Promise<void> {
  await canvas.findByRole('button', { name: 'Edit: Refunds' });
}
