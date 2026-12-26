import type { StoryObj } from '@soroe/soroe';
import { expect, waitFor, within } from '@soroe/soroe/test';

import { drawnThings } from './diagramKits';
import { openFormat } from './diagramPanels';

type Steps = Parameters<NonNullable<StoryObj['play']>>[0];

/** Chooses the button of the catalog, and makes it the main one of the page. */
export async function changePart(steps: Steps): Promise<void> {
  const { canvas, canvasElement, userEvent } = steps;
  await drawnThings(2)(steps);
  const drawing = canvas.getByRole('application', { name: 'Drawing' });
  await waitFor(() => expect(canvasElement.querySelectorAll('.meguri-screen')).toHaveLength(2));
  drawing.focus();
  await userEvent.keyboard('{Enter}{Tab}{Tab}');
  await openFormat(canvas, userEvent);
  const panel = within(await canvas.findByRole('region', { name: 'Component of a catalog' }));
  await userEvent.selectOptions(await panel.findByLabelText('tone'), 'primary');
  await waitFor(() => {
    const button = canvasElement.querySelector('.meguri-screen button');
    // As it was given: in high contrast the system paints it in a color of its own
    return expect(button?.getAttribute('style')).toContain('rgb(31, 95, 191)');
  });
}
