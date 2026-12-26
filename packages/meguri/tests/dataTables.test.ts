/** The tables of a database in the editor on the page: the part of the panel, what is not yet right, and the window with the SQL. */
import { afterEach, describe, expect, test } from 'bun:test';

import { flush, setupDom } from '../../../tests/dom';
import { all, one } from '../../../tests/stage';
import { diagramFromText } from '../../core/src/index';
import { clear, click, key, canvas, open, textsOf, type Opened } from './editorStage';

setupDom();
afterEach(clear);

const SHOP = `CREATE TABLE users (id bigint PRIMARY KEY, name text);
  CREATE TABLE orders (id bigint PRIMARY KEY, user_id int);`;
const shop = (more = ''): Promise<Opened> => open({ defaultDiagram: diagramFromText(SHOP + more) });
const part = (label: string): HTMLElement | undefined =>
  all(`aside[aria-label="Format"] section[aria-label="${label}"]`)[0];
/** A field of a part of the panel, by what stands before it. */
function field(label: string, name: string): HTMLInputElement | HTMLSelectElement {
  const found = [...(part(label)?.querySelectorAll('label') ?? [])]
    .find((el) => el.textContent.startsWith(name))
    ?.querySelector<HTMLInputElement | HTMLSelectElement>('input, select');
  if (!found) throw new Error(`no field ${name}`);
  return found;
}
async function tell(to: HTMLInputElement | HTMLSelectElement, value: string): Promise<void> {
  to.value = value;
  to.dispatchEvent(
    new Event(to instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }),
  );
  await flush();
}
const listed = (): string[] =>
  [...(part('Database table')?.querySelectorAll('li') ?? [])].map((el) => el.textContent);

describe('the panel', () => {
  test('changes a column, and lets it refer to another table', async () => {
    const editor = await open();
    await click('Database table');
    expect(listed()).toEqual(['PK id bigint', 'NN name varchar(255)']);
    await tell(field('Database table', 'Name'), 'users');
    await tell(field('Database table', 'Description'), 'Who buys');
    expect(textsOf(editor.now())).toContain('users  (Who buys)');

    await click('NN name varchar(255)');
    expect(all('[aria-current="true"]').map((el) => el.textContent)).toContain(
      'NN name varchar(255)',
    );
    await tell(field('Column', 'Name'), 'mail');
    await tell(field('Column', 'Default'), "'none'");
    field('Column', 'Unique').click();
    await flush();
    expect(textsOf(editor.now())).toContain("UK, NN  mail: varchar(255) = 'none'");

    await tell(
      field('Database table', 'Add a reference to'),
      field('Database table', 'Add a reference to').querySelectorAll('option')[1]?.value ?? '',
    );
    expect(listed().at(-1)).toBe('FK parent_id bigint');
    await tell(field('Column', 'When that is deleted'), 'SET NULL');
    expect(field('Column', 'When that is deleted').value).toBe('SET NULL');
    await tell(field('Column', 'Refers to'), '');
    expect(listed().at(-1)).toBe('parent_id bigint');
    expect(field('Column', 'Refers to').value).toBe('');

    await click('Move the column up');
    expect(listed().map((text) => text.split(' ').at(-2))).toEqual(['id', 'parent_id', 'mail']);
    await click('Delete the column');
    expect(listed()).toHaveLength(2);
    expect(part('Column')).toBeUndefined();
  });
  test('is not there for other things', async () => {
    await open();
    await click('Rectangle');
    expect(part('Database table')).toBeUndefined();
    canvas().focus();
    await key('Escape');
    expect(part('Check of the tables')).toBeUndefined();
  });
  test('says what is not yet right, and a press goes there', async () => {
    await shop('CREATE TABLE logs (at timestamp);');
    canvas().focus();
    await key('Escape');
    expect(part('Check of the tables')?.textContent).toContain('“logs” has no primary key.');
    await click('“logs” has no primary key.');
    expect(field('Database table', 'Name').value).toBe('logs');
  });
});

describe('the window', () => {
  const item = (): HTMLElement | undefined =>
    all('[role="menuitem"]').find((el) => el.textContent.trim().startsWith('Export the tables'));
  test('is offered only with a table on the page', async () => {
    await open();
    expect(item()).toBeUndefined();
    await click('Database table');
    expect(item()).toBeDefined();
  });
  test('shows the SQL of each database, and the document', async () => {
    await shop('CREATE TABLE logs (at timestamp);');
    item()?.click();
    await flush();
    const dialog = one(`#${CSS.escape(item()?.getAttribute('commandfor') ?? '-')}`);
    const text = (): string => dialog.querySelector('textarea')?.value ?? '';
    expect(text()).toContain('CREATE TABLE users (\n  id bigint,\n  name text,');
    expect(dialog.textContent).toContain('One thing in the tables');
    const kind = dialog.querySelector('select');
    if (kind === null) throw new Error('no choice');
    await tell(kind, 'sheet');
    expect(text()).toStartWith('## users\n\n| Column | Type |');
    await tell(kind, 'mysql');
    expect(text()).toContain('CREATE TABLE orders');
  });
});
