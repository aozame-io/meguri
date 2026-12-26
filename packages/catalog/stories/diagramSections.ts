/** What the story of sections does. */
import { expect, waitFor, within } from '@soroe/soroe/test';

import { drawnThings } from './diagramKits';
import type { Steps } from './diagramPanels';

/** Puts a section around the two screens of the orders, and leaves them where they are. */
export async function putSection(steps: Steps): Promise<void> {
  const { canvas, canvasElement, userEvent } = steps;
  await drawnThings(29)(steps);
  const nameOf = (id: string): Element => {
    const found = canvasElement.querySelector(`[data-name="${id}"]`);
    if (found === null) throw new Error(`no name of ${id}`);
    return found;
  };
  await userEvent.click(nameOf('orders'));
  await userEvent.keyboard('{Shift>}');
  await userEvent.click(nameOf('order'));
  await userEvent.keyboard('{/Shift}');
  await userEvent.click(canvas.getByLabelText('Order and groups', { selector: 'summary' }));
  const page = within(canvasElement.ownerDocument.body);
  await userEvent.click(await page.findByRole('menuitem', { name: 'Put a section around it' }));
  await drawnThings(30)(steps);
  await waitFor(() =>
    expect(canvasElement.querySelector('[role="application"]')).toHaveTextContent('Section'),
  );
}
