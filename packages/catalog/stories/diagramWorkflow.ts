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

/** Goes through the list of what is wrong to the line that has no word on it, and back to the list. */
export async function goToMistake({ canvas, canvasElement, userEvent }: Steps): Promise<void> {
  await canvas.findByRole('application', { name: 'Drawing' });
  const signs = (): number => canvasElement.querySelectorAll('[data-part="problem"]').length;
  await waitFor(() => expect(signs()).toBe(2));
  await openFormat(canvas, userEvent);
  const wrong = { name: 'Say when this way is taken.' };
  await userEvent.click(await canvas.findByRole('button', wrong));
  await canvas.findByRole('region', { name: 'Line between steps' });
  await userEvent.click(canvas.getByRole('application', { name: 'Drawing' }));
  await canvas.findByRole('button', wrong);
}

/** Presses one step with the pointer, and the next one with the keyboard. */
export async function openStep({ canvas, userEvent }: Steps): Promise<void> {
  const status = canvas.getByRole('status');
  await userEvent.click(await canvas.findByRole('button', { name: /^Request/u }));
  await waitFor(() => expect(status).toHaveTextContent('You pressed'));
  const before = status.textContent;
  await userEvent.tab();
  await userEvent.keyboard('{Enter}');
  await waitFor(() => expect(status.textContent).not.toBe(before));
}

/** Adds a field with its button, and writes its question. */
export async function addField({ canvas, canvasElement, userEvent }: Steps): Promise<void> {
  const inForm = (): number => canvasElement.querySelectorAll('[data-step] label').length;
  await waitFor(() => expect(inForm()).toBe(4));
  await userEvent.click(canvas.getByRole('button', { name: 'Number' }));
  const question = await canvas.findByRole('textbox', { name: 'Question' });
  await userEvent.clear(question);
  await userEvent.type(question, 'How many people?');
  await waitFor(() => expect(inForm()).toBe(5));
  await waitFor(() => expect(question).toHaveValue('How many people?'));
}
