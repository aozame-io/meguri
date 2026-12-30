/** What the story of the tables of a database does. */
import { expect, waitFor, within } from '@soroe/soroe/test';

import { opened, openFormat, type Steps } from './diagramPanels';

/** Chooses a column in the panel, and lets it refer to another table. */
export async function referToMember({ canvas, userEvent }: Steps): Promise<void> {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  await waitFor(() => expect(drawing.querySelectorAll('[data-thing]').length).toBeGreaterThan(12));
  drawing.focus();
  // The third table comes after the two others and their columns
  await userEvent.keyboard(`{Enter}${'{Tab}'.repeat(8)}`);
  await openFormat(canvas, userEvent);
  // The panel follows what is chosen a moment later, with other parts
  await userEvent.click(await canvas.findByRole('button', { name: 'member_id int' }));
  await waitFor(() => expect(canvas.getByDisplayValue('member_id')).toBeVisible());
  const column = within(canvas.getByRole('region', { name: 'Column' }));
  const tables = column.getByRole('combobox', { name: 'Refers to' });
  // What is said of the table stands behind its name
  await userEvent.selectOptions(tables, within(tables).getByRole('option', { name: /^members/u }));
  // It gets the type of the key there
  await waitFor(() => expect(column.getByRole('combobox', { name: 'Type' })).toHaveValue('bigint'));
}

/** Makes tables of SQL, writes another type into a column, and reads that in the SQL beside the drawing. */
export async function readInSql({ canvas, userEvent }: Steps): Promise<void> {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  await userEvent.click(await canvas.findByTitle('File'));
  await userEvent.click(await canvas.findByRole('menuitem', { name: 'Insert from text' }));
  const first = within(await canvas.findByRole('dialog', { name: 'Insert from text' }));
  const typed =
    'CREATE TABLE books (id bigint PRIMARY KEY);\n-- who has it\nCREATE TABLE loans (book_id int REFERENCES books (id));';
  await userEvent.type(first.getByRole('textbox', { name: 'Text' }), typed);
  await userEvent.click(first.getByRole('button', { name: 'Insert' }));
  await waitFor(() => expect(drawing).toHaveTextContent('book_id'));
  const things = [...drawing.querySelectorAll('[data-thing]')];
  const column = things.findLast((thing) => thing.textContent.includes('book_id'));
  if (column === undefined) throw new Error('no column is drawn');
  const { left, top, width, height } = column.getBoundingClientRect();
  const coords = { clientX: left + width / 2, clientY: top + height / 2 };
  await userEvent.pointer({ keys: '[MouseLeft][MouseLeft]', target: column, coords });
  const field = await canvas.findByRole('textbox', { name: 'Text' });
  field.textContent = 'FK, NN  book_id: bigint';
  field.dispatchEvent(new InputEvent('input', { bubbles: true }));
  await userEvent.keyboard('{Escape}');
  await openFormat(canvas, userEvent);
  await userEvent.click(await canvas.findByRole('button', { name: 'Edit the text' }));
  const beside = within(await canvas.findByRole('complementary', { name: 'Edit as text' }));
  const sql = beside.getByRole('textbox', { name: 'Text' });
  await waitFor(() =>
    expect(sql).toHaveValue(typed.replace('book_id int', 'book_id bigint NOT NULL')),
  );
}

/** Opens the window with the tables as a text, and takes the schema of Drizzle. */
export async function giveDrizzle({ canvas, userEvent }: Steps): Promise<void> {
  await userEvent.click(await canvas.findByTitle('File'));
  await userEvent.click(await canvas.findByRole('menuitem', { name: /^Export the tables/u }));
  const window = within(await canvas.findByRole('dialog', { name: /^Export the tables/u }));
  await userEvent.selectOptions(
    window.getByRole('combobox', { name: 'As' }),
    'Drizzle (PostgreSQL)',
  );
  await waitFor(() =>
    expect(
      window.getByDisplayValue(/bookId: bigint\('book_id', .*references\(\(\) => books\.id\)/u),
    ).toBeVisible(),
  );
}

/** Gives tables that were drawn by hand their SQL, and adds one by that. */
export async function giveSql({ canvas, userEvent }: Steps): Promise<void> {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  await waitFor(() => expect(drawing.querySelectorAll('[data-thing]').length).toBeGreaterThan(12));
  await userEvent.click(await canvas.findByTitle('File'));
  await userEvent.click(await canvas.findByRole('menuitem', { name: 'Edit as text' }));
  const beside = within(await canvas.findByRole('complementary', { name: 'Edit as text' }));
  await userEvent.click(beside.getByRole('button', { name: 'Make SQL of the tables' }));
  const sql = await beside.findByRole('textbox', { name: 'Text' });
  await userEvent.type(sql, '\nCREATE TABLE authors (id bigint PRIMARY KEY);');
  await waitFor(() => expect(drawing).toHaveTextContent('authors'));
}

/** Gives tables that came of a sketch their ER diagram as Mermaid, and adds one by that. */
export async function giveEntities(steps: Steps): Promise<void> {
  const { canvas, userEvent } = steps;
  await giveMeaning(steps);
  await userEvent.click(await canvas.findByTitle('File'));
  await userEvent.click(await canvas.findByRole('menuitem', { name: 'Edit as text' }));
  const beside = within(await canvas.findByRole('complementary', { name: 'Edit as text' }));
  await userEvent.click(
    beside.getByRole('button', { name: 'Make a Mermaid ER diagram of the tables' }),
  );
  const text = await beside.findByRole('textbox', { name: 'Text' });
  await expect(text).toHaveTextContent('erDiagram');
  await userEvent.type(text, '\ncoupons {{\n  bigint id PK\n}');
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  // The note says “coupons” from the beginning
  const ofCoupons = (): Element[] =>
    [...drawing.querySelectorAll('[data-thing]')].filter((one) => one.textContent === 'coupons');
  await waitFor(() => expect(ofCoupons()).not.toHaveLength(0));
}

/** Begins a page with a text, and types half of another table. */
export async function beginWithSql({ canvas, userEvent }: Steps): Promise<void> {
  await userEvent.click(await canvas.findByTitle('File'));
  await userEvent.click(await canvas.findByRole('menuitem', { name: 'Edit as text' }));
  const beside = within(await canvas.findByRole('complementary', { name: 'Edit as text' }));
  await userEvent.click(beside.getByRole('button', { name: 'Insert from text' }));
  const typing = within(await canvas.findByRole('dialog', { name: 'Insert from text' }));
  await userEvent.type(typing.getByRole('textbox'), 'CREATE TABLE books (id bigint);');
  await userEvent.click(typing.getByRole('button', { name: 'Insert' }));
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  await waitFor(() => expect(drawing).toHaveTextContent('books'));
  // Nothing else can be typed in while the window goes
  await waitFor(() => expect(canvas.queryByRole('dialog')).toBeNull());
  const sql = await beside.findByRole('textbox', { name: 'Text' });
  await userEvent.type(sql, '\nCREATE TABLE loans (\n  id bigint');
  await beside.findByText(/^Line 2 is not finished yet/u);
}

/** Chooses the line between two tables, and lets each book be lent only once. */
export async function relateOnce({ canvas, userEvent }: Steps): Promise<void> {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  const things = () => drawing.querySelectorAll('[data-thing]').length;
  await waitFor(() => expect(things()).toBeGreaterThan(12));
  drawing.focus();
  // The line is the last of all
  await userEvent.keyboard(`{Enter}${'{Tab}'.repeat(Math.max(0, things() - 1))}`);
  await openFormat(canvas, userEvent);
  const relation = within(await canvas.findByRole('region', { name: 'Relation' }));
  await userEvent.selectOptions(relation.getByRole('combobox', { name: 'How many' }), 'one');
  await waitFor(() => expect(drawing).toHaveTextContent('FK, UK, NN'));
}

/** Makes tables of the boxes that somebody drew, and relations of the lines between them. */
export async function giveMeaning({ canvas, userEvent }: Steps): Promise<void> {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  await waitFor(() => expect(drawing).toHaveTextContent('customers'));
  drawing.focus();
  await userEvent.keyboard('{Control>}a{/Control}');
  await openFormat(canvas, userEvent);
  await userEvent.click(await canvas.findByRole('button', { name: 'Make a database table' }));
  // A line brings the column that it needs
  await waitFor(() => expect(drawing).toHaveTextContent('customer_id'));
  await expect(drawing).toHaveTextContent('Later: coupons?');
  // What a table has set opens by itself in the panel, in a slow motion
  const panel = canvas.getByRole('complementary', { name: 'Format' });
  await Promise.all([...panel.querySelectorAll('details[open]')].map((part) => opened(part)));
}
