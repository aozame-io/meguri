/** What the story of a prototype does that is begun on an empty page. */
import { expect, waitFor, within } from '@soroe/soroe/test';

import type { Steps } from './diagramPanels';

/** Takes the template from the empty page, and buys a tea. */
export async function beginPrototype({ canvas, userEvent }: Steps): Promise<void> {
  await canvas.findByRole('navigation', { name: 'Pages' });
  await userEvent.click(await canvas.findByRole('button', { name: 'Insert a template' }));
  await userEvent.click(await canvas.findByRole('button', { name: 'Prototype of an app' }));
  await userEvent.click(await canvas.findByRole('button', { name: 'Try the screens' }));
  const window = await canvas.findByRole('dialog', { name: 'Try the screens' });
  const inside = within(window);
  const shown = async (name: string): Promise<void> => {
    await waitFor(() => expect(inside.getByRole('status')).toHaveTextContent(name));
    await waitFor(() => expect(window.querySelectorAll('.meguri-play')).toHaveLength(1));
  };
  await shown('Tea shop');
}
