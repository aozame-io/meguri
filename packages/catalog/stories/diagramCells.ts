/** What the stories of a page that is a table do. */
import { showFormat, type Steps } from './diagramPanels';

/** Goes to the income and puts the largest first, then chooses a few cells to add them up. */
export async function orderRows({ canvas, userEvent }: Steps): Promise<void> {
  const cell = await canvas.findByRole('textbox', { name: /^A1/u });
  cell.focus();
  await userEvent.keyboard('{ArrowDown}{End}');
  await canvas.findByRole('textbox', { name: /^I2/u });
  await userEvent.click(await canvas.findByRole('button', { name: 'Sort from the largest' }));
  // The row of the coffee, which stood last. The total stays below
  await canvas.findByRole('textbox', { name: 'I2 1205' });
  await userEvent.keyboard('{Shift>}{ArrowDown}{ArrowDown}{/Shift}');
  await canvas.findByText('Count: 3');
}

/** Shows the income as money, and gives its cells a color and a border around them. */
export async function paintCells({ canvas, userEvent }: Steps): Promise<void> {
  const cell = await canvas.findByRole('textbox', { name: /^A1/u });
  cell.focus();
  await userEvent.keyboard('{ArrowDown}{End}');
  await canvas.findByRole('textbox', { name: /^I2/u });
  await userEvent.keyboard('{Shift>}{ArrowDown}{ArrowDown}{/Shift}');
  const choose = async (menu: string, item: string): Promise<void> => {
    await userEvent.click(await canvas.findByLabelText(menu, { selector: 'summary' }));
    await userEvent.click(await canvas.findByRole('menuitem', { name: item }));
  };
  await choose('Number format', '$1,234 (dollars)');
  await canvas.findByRole('textbox', { name: /^I2 \$/u });
  await choose('Color and borders of cells', 'Light green');
  await choose('Color and borders of cells', 'Border around the selection');
}

/** Makes a chart of the table, on a page of its own. */
export async function drawTable(steps: Steps): Promise<void> {
  const { canvas, userEvent } = steps;
  await userEvent.click(await canvas.findByRole('button', { name: 'Make a chart' }));
  await showFormat(steps);
  await canvas.findByRole('button', { name: 'Open the table' });
}
