/** What the stories of slides do. */
import { expect, waitFor, within } from '@soroe/soroe/test';

import { openFormat, showAll, type Steps } from './diagramPanels';

/**
 * A phone has the list in a panel that is closed, and the button below the drawing. Anywhere else the list only comes a moment
 * after the first slide, and the same button would close it.
 */
async function openSlides({
  canvas,
  userEvent,
}: Pick<Steps, 'canvas' | 'userEvent'>): Promise<void> {
  if (globalThis.innerWidth < 600)
    await userEvent.click(canvas.getByRole('button', { name: 'Shapes' }));
  await canvas.findByRole('tab', { name: 'Slides' });
}

/** Begins with slides in an empty drawing, writes a title, and adds a slide with two columns. */
export async function makeSlides({ canvas, userEvent }: Steps): Promise<void> {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  await waitFor(() => expect(drawing.querySelector('svg')).not.toBeNull());
  const count = (wanted: number): Promise<void> =>
    waitFor(() => expect(drawing.querySelectorAll('[data-thing]')).toHaveLength(wanted));
  await userEvent.click(await canvas.findByTitle('File'));
  await userEvent.click(await canvas.findByRole('menuitem', { name: 'Make slides' }));
  await userEvent.click(await canvas.findByRole('button', { name: 'Begin with an empty slide' }));
  await count(2);
  const [title] = drawing.querySelectorAll('[data-thing]');
  if (title === undefined) throw new Error('a slide has a place for its title');
  await userEvent.dblClick(title);
  const field = await within(drawing).findByRole('textbox');
  await waitFor(() => expect(field).toHaveFocus());
  // The simulated keyboard does not write into a field that is no `input`
  field.textContent = 'Spring plans';
  field.dispatchEvent(new InputEvent('input', { bubbles: true }));
  await userEvent.keyboard('{Escape}');
  await waitFor(() => expect(drawing).toHaveTextContent('Spring plans'));
  await openSlides({ canvas, userEvent });
  const panel = within(await canvas.findByRole('complementary', { name: 'Shapes' }));
  await userEvent.click(await panel.findByTitle('Add a slide'));
  await userEvent.click(await panel.findByRole('menuitem', { name: 'Two columns' }));
  await count(3);
  await expect(await panel.findByRole('button', { name: 'Slide 1: Spring plans' })).toBeVisible();
}

/** Makes slides of the text that the window begins with. */
export async function writeTalk({ canvas, userEvent }: Steps): Promise<void> {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  await waitFor(() => expect(drawing.querySelector('svg')).not.toBeNull());
  await userEvent.click(await canvas.findByRole('button', { name: 'Write a talk' }));
  const window = within(await canvas.findByRole('dialog', { name: 'Write a talk' }));
  await userEvent.click(window.getByRole('button', { name: 'Make slides' }));
  await waitFor(() => expect(drawing).toHaveTextContent('What do we want to decide?'));
  await openSlides({ canvas, userEvent });
  await userEvent.click(await canvas.findByRole('button', { name: 'Slide 4: How B would look' }));
  await waitFor(() => expect(drawing).toHaveTextContent('Order API'));
}

/** Goes from the picture on a slide to the page that it shows. */
export async function followPlan({ canvas, userEvent }: Steps): Promise<void> {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  const shown = await waitFor(() => {
    const found = drawing.querySelector('[data-thing="plan"]');
    if (found === null) throw new Error('the slide shows the plan');
    return found;
  });
  await userEvent.click(shown);
  await openFormat(canvas, userEvent);
  await expect(await canvas.findByRole('button', { name: 'Open the page' })).toBeVisible();
}

/** Gives the slides another theme, and adds a shape in its colors. */
export async function dressSlides({ canvas, userEvent }: Steps): Promise<void> {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  const drawn = (): Element[] => [...drawing.querySelectorAll('[data-thing]')];
  await waitFor(() => expect(drawn()).toHaveLength(2));
  // On a phone the panels are closed
  const themes = (): HTMLElement | null =>
    canvas.queryByRole('group', { name: 'Colors and fonts' });
  if (themes() === null) await userEvent.click(canvas.getByRole('button', { name: 'Format' }));
  await waitFor(() => expect(themes()).toBeVisible());
  const dusk = await canvas.findByRole('button', { name: 'Dusk' });
  await userEvent.click(dusk);
  await waitFor(() => expect(dusk).toHaveAttribute('aria-pressed', 'true'));
  await showAll(canvas, userEvent);
  await expect(await canvas.findByRole('group', { name: 'Accent 1' })).toBeInTheDocument();
}

/** Shows the slides, and goes on to the second with a click. */
export async function showSlides({ canvas, userEvent }: Steps): Promise<void> {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  await waitFor(() => expect(drawing.querySelectorAll('[data-thing]')).toHaveLength(2));
  await userEvent.click(await canvas.findByRole('button', { name: 'Present the pages' }));
  const window = within(await canvas.findByRole('dialog', { name: 'Present the pages' }));
  await waitFor(() => expect(window.getByText('1 of 3: Slide 1')).toBeInTheDocument());
  await userEvent.click(window.getByRole('application', { name: 'Drawing' }));
  await waitFor(() => expect(window.getByText('2 of 3: Slide 2')).toBeInTheDocument());
  // This slide has a link, and Enter begins to choose instead of going on
  await userEvent.keyboard('{Enter}');
  await waitFor(() => expect(window.getByText(/“Three beds, three seasons”/u)).toBeInTheDocument());
  // The buttons stay for as long as one has the focus, also in the picture of this story
  window.getByRole('button', { name: 'Next page' }).focus();
}

/** Lets the bed of the summer come first. */
export async function orderTurns({ canvas, userEvent }: Steps): Promise<void> {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  await waitFor(() => expect(drawing.querySelectorAll('[data-thing]')).toHaveLength(7));
  const turns = (): HTMLElement | null => canvas.queryByRole('region', { name: 'Coming up' });
  // On a phone the panels are closed
  if (turns() === null) await userEvent.click(canvas.getByRole('button', { name: 'Format' }));
  await userEvent.click(
    await canvas.findByRole('button', { name: '2. Tomatoes in summer, Under glass until May' }),
  );
  await waitFor(() => expect(canvas.getByText('Turn 2 of 3')).toBeVisible());
  await userEvent.click(canvas.getByRole('button', { name: 'Come earlier' }));
  await waitFor(() => expect(canvas.getByText('Turn 1 of 3')).toBeVisible());
  await expect(canvas.getByRole('button', { name: 'Come earlier' })).toBeDisabled();
}

/** Opens the numbers of the first chart, and changes one. */
export async function countHarvest({ canvas, userEvent }: Steps): Promise<void> {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  await waitFor(() => expect(drawing.querySelectorAll('[data-thing]')).toHaveLength(4));
  const chart = drawing.querySelector('[data-thing="c1"]');
  if (chart === null) throw new Error('no chart');
  await userEvent.click(chart);
  await openFormat(canvas, userEvent);
  await userEvent.click(await canvas.findByRole('button', { name: 'Edit the numbers…' }));
  const field = await canvas.findByRole('textbox', { name: 'August, This year' });
  await userEvent.clear(field);
  await userEvent.type(field, '30');
  await waitFor(() => expect(drawing.textContent).toContain('30'));
  await userEvent.click(canvas.getByRole('button', { name: 'Close' }));
  await waitFor(() => expect(field).not.toBeVisible());
  // The window fades over the drawing in many small paintings, and the edges below come out a little different each time.
  // All is painted anew, so that the picture of this story is always the same
  const { style } = document.body;
  style.opacity = '0';
  await new Promise((resolve) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(resolve);
    });
  });
  style.opacity = '';
}
