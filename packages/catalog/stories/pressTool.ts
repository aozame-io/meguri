/** The bar over the drawing, which is shorter on a phone. */
import type { Steps } from './diagramPanels';

/** Presses a tool of the bar, or the item of “More tools” that stands for it where there is no room. */
export async function pressTool({ canvas, userEvent }: Steps, name: string): Promise<void> {
  const button = canvas.queryByRole('button', { name });
  if (button !== null) {
    await userEvent.click(button);
    return;
  }
  await userEvent.click(canvas.getByLabelText('More tools', { selector: 'summary' }));
  await userEvent.click(await canvas.findByRole('menuitem', { name }));
}
