/** What the stories of the File menu do. */
import { expect, waitFor, within } from '@soroe/soroe/test';

import type { Steps } from './diagramPanels';

/** Asks for a picture with nothing behind it, and closes the window again. */
export async function makePicture({ canvas, userEvent }: Steps): Promise<void> {
  await canvas.findByRole('navigation', { name: 'Pages' });
  await userEvent.click(canvas.getByLabelText('File', { selector: 'summary' }));
  await userEvent.click(await canvas.findByRole('menuitem', { name: 'Picture with settings…' }));
  const window = within(await canvas.findByRole('dialog', { name: 'Picture with settings…' }));
  await userEvent.selectOptions(
    await window.findByRole('combobox', { name: 'Behind it' }),
    'Transparent',
  );
  await userEvent.selectOptions(window.getByRole('combobox', { name: 'Size' }), '4×');
  await waitFor(() => expect(window.getByRole('status')).toHaveTextContent(/px$/u));
  await userEvent.click(window.getByRole('button', { name: 'Cancel' }));
}
