/** What the stories of workflows do. */
import { expect, waitFor } from '@soroe/soroe/test';

import { openFormat, type Steps } from './diagramPanels';

/** Goes to the second approval with the keyboard, and says who else approves there. */
export async function chooseApprover({ canvas, userEvent }: Steps): Promise<void> {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  await waitFor(() => expect(drawing.querySelectorAll('[data-thing]')).toHaveLength(10));
  drawing.focus();
  await userEvent.keyboard('{Enter}{Tab}{Tab}{Tab}');
  await openFormat(canvas, userEvent);
  // Each step has a field of its own: that of the first approval is there for a moment
  const who = (): HTMLElement => canvas.getByRole('combobox', { name: 'Who approves' });
  await waitFor(() => expect(who()).toHaveValue('director'));
  await userEvent.selectOptions(who(), 'Accounting');
  await waitFor(() => expect(who()).toHaveValue('accounting'));
}
