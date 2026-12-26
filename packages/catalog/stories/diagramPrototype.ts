/** What the story of a prototype does that is begun on an empty page. */
import { expect, waitFor, within } from '@soroe/soroe/test';

import type { Steps } from './diagramPanels';

/** Takes the template from the empty page, and looks at a tea in it. */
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
  await userEvent.click(inside.getByRole('button', { name: /Green tea/u }));
  await waitFor(() => expect(inside.getByRole('status')).not.toHaveTextContent('Tea shop'));
  await userEvent.click(inside.getByRole('button', { name: 'Close' }));
  await waitFor(() => expect(canvas.queryByRole('dialog')).toBeNull());
}
