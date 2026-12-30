/** What the story of sections does. */
import { expect, waitFor } from '@soroe/soroe/test';

import { itemOf } from './asking';
import { drawnThings } from './diagramKits';
import type { Steps } from './diagramPanels';

/** Puts a section around the two screens of the orders, and leaves them where they are. */
export async function putSection(steps: Steps): Promise<void> {
  const { canvasElement, userEvent } = steps;
  await drawnThings(29)(steps);
  // By the screens themselves: seen from as far as on a phone, their names are not written
  const screenOf = (id: string): Element => {
    const found = canvasElement.querySelector(`[data-thing="${id}"]`);
    if (found === null) throw new Error(`no screen ${id}`);
    return found;
  };
  await userEvent.click(screenOf('orders'));
  await userEvent.keyboard('{Shift>}');
  await userEvent.click(screenOf('order'));
  await userEvent.keyboard('{/Shift}');
  await userEvent.pointer({ keys: '[MouseRight]', target: screenOf('order') });
  await userEvent.click(await itemOf(steps, 'Put a section around it'));
  await drawnThings(30)(steps);
  await waitFor(() =>
    expect(canvasElement.querySelector('[role="application"]')).toHaveTextContent('Section'),
  );
}
