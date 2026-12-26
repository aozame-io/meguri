/** What the stories of styles, spacing, corners, shadows and flowing lines do. */
import { expect, waitFor, within } from '@soroe/soroe/test';

import { askFirst } from './asking';
import { drawnThings } from './diagramKits';
import { openFormat, type Steps } from './diagramPanels';

/** Chooses the card, and takes its shadow away for a moment: it comes back as it was. */
export async function switchShadow(steps: Steps): Promise<void> {
  const { canvas, userEvent } = steps;
  await drawnThings(5)(steps);
  const drawing = canvas.getByRole('application', { name: 'Drawing' });
  drawing.focus();
  await userEvent.keyboard('{Enter}');
  await openFormat(canvas, userEvent);
  await expect(await canvas.findByRole('spinbutton', { name: /^Corner radius/u })).toHaveValue(16);
  const softEdges = (): number => drawing.querySelectorAll('feGaussianBlur').length;
  await userEvent.click(canvas.getByRole('checkbox', { name: 'Shadow' }));
  await waitFor(() => expect(softEdges()).toBe(1));
  await userEvent.click(canvas.getByRole('checkbox', { name: 'Shadow' }));
  await waitFor(() => expect(softEdges()).toBe(2));
  await expect(await canvas.findByRole('spinbutton', { name: 'Shadow blur' })).toHaveValue(24);
}

/** Makes a text style italic, and with it all that goes by it. */
export async function changeStyle({ canvas, canvasElement, userEvent }: Steps): Promise<void> {
  await canvas.findByRole('application', { name: 'Drawing' });
  const slanted = (): number => canvasElement.querySelectorAll('text[font-style="italic"]').length;
  await waitFor(() => expect(canvasElement.querySelectorAll('[data-thing]')).toHaveLength(5));
  await expect(slanted()).toBe(0);
  await openFormat(canvas, userEvent);
  const style = within(await canvas.findByRole('group', { name: 'Heading' }));
  await userEvent.click(style.getByRole('button', { name: 'Italic' }));
  await waitFor(() => expect(slanted()).toBe(4));
}

/** Stops what flows along the lines, and lets it go again. */
export async function stopFlow({ canvas, userEvent }: Steps): Promise<void> {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  // A ring is drawn as two
  await waitFor(() => expect(drawing.querySelectorAll('path[data-flow]')).toHaveLength(4));
  await userEvent.click(canvas.getByRole('button', { name: 'Stop the flow' }));
  await waitFor(() => expect(drawing).toHaveAttribute('data-flow', 'still'));
  await userEvent.click(await canvas.findByRole('button', { name: 'Let it flow' }));
  await waitFor(() => expect(drawing).toHaveAttribute('data-flow', 'on'));
}

/** Puts the lines of the text close together, and apart again. */
export async function spreadLines(steps: Steps): Promise<void> {
  const { canvas, userEvent } = steps;
  await drawnThings(4)(steps);
  const drawing = canvas.getByRole('application', { name: 'Drawing' });
  const apart = (): number => {
    const [first, second] = [...drawing.querySelectorAll('[data-thing="words"] text')].map((line) =>
      Number(line.getAttribute('y')),
    );
    return Math.round((second ?? 0) - (first ?? 0));
  };
  drawing.focus();
  await userEvent.keyboard('{Enter}{Tab}{Tab}{Tab}');
  await openFormat(canvas, userEvent);
  await expect(apart()).toBe(24);
  // The panel follows what is chosen a moment later
  await waitFor(() =>
    expect(canvas.getByRole('spinbutton', { name: /^Line height/u })).toHaveValue(1.7),
  );
  const lines = canvas.getByRole('spinbutton', { name: /^Line height/u });
  await userEvent.clear(lines);
  await userEvent.type(lines, '0.9');
  await waitFor(() => expect(apart()).toBe(13));
  await userEvent.clear(lines);
  await userEvent.type(lines, '1.7');
  await waitFor(() => expect(apart()).toBe(24));
  // Focus scrolled the panel while it was still being laid out, which leaves it a pixel higher or lower
  lines.scrollIntoView({ block: 'center' });
}

/** Makes one more place for lines, at the left of the upper edge. */
export async function addPort(steps: Steps): Promise<void> {
  const drawing = await askFirst(steps, 'Add a connection point here', [0.125, 0.04]);
  await waitFor(() => expect(drawing.querySelectorAll('[data-part="port"]')).toHaveLength(5));
}
