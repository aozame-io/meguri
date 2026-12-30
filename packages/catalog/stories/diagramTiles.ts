/** What the story of a cloth with cherries does. */
import { expect, waitFor } from '@soroe/soroe/test';

import { openFormat, type Steps } from './diagramPanels';

/** Makes the cherry the pattern of the cloth, by a press on it. */
export async function coverWithCherries({ canvas, userEvent }: Steps): Promise<void> {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  const thing = (id: string) => drawing.querySelector<SVGElement>(`[data-thing="${id}"]`);
  await waitFor(() => expect(thing('cloth')).not.toBeNull(), { timeout: 5000 });
  const press = async (id: string): Promise<void> => {
    const found = thing(id);
    if (found === null) throw new Error(`there is no ${id}`);
    await userEvent.click(found);
  };
  await press('cloth');
  await openFormat(canvas, userEvent);
  const kind = await canvas.findByRole('combobox', { name: 'Kind' });
  await userEvent.selectOptions(kind, 'shape');
  await userEvent.click(await canvas.findByRole('button', { name: 'Choose on the drawing' }));
  await press('left');
  await waitFor(() =>
    expect(canvas.getByRole('combobox', { name: 'Pattern' })).toHaveValue('cherry'),
  );
  await waitFor(() => expect(thing('cloth')?.querySelector('use')).not.toBeNull());
}
