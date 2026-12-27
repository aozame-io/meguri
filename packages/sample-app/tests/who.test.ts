import { afterEach, beforeAll, expect, test } from 'bun:test';

import { flush, setupDom, waitFor } from '../../../tests/dom';
import { all, clear, draw, one } from '../../../tests/stage';

setupDom();
// happy-dom has no popovers
beforeAll(() => {
  Object.assign(HTMLElement.prototype, {
    showPopover: () => undefined,
    hidePopover: () => undefined,
  });
});
afterEach(() => clear());

const COMPANY = {
  units: [
    { id: 'all', name: 'Company' },
    { id: 'sales', name: 'Sales', parent: 'all' },
  ],
  members: [
    { id: 'a', name: 'Aya', unit: 'all', title: 'Lead' },
    { id: 'b', name: 'Ken', unit: 'sales', title: 'Lead' },
    { id: 'c', name: 'Ken' },
  ],
};
const show = async (value: string) => {
  const { Who } = await import('../src/who');
  const chosen: string[] = [];
  draw(Who, {
    label: 'Who approves',
    organization: COMPANY,
    value,
    onChange: (name: string) => chosen.push(name),
  });
  await flush();
  return { chosen, field: one('input[role="combobox"]') as HTMLInputElement };
};
const options = () => all('[role="option"]');

test('people, units and titles are there to choose, each name once, and the name is kept', async () => {
  const { chosen, field } = await show('');
  field.click();
  await waitFor(() => options().length > 0);
  const found = ['Aya', 'Ken', 'Company', 'Sales', 'Lead'].map(
    (name, i) => options()[i]?.textContent.includes(name) ?? false,
  );
  expect(found).toEqual([true, true, true, true, true]);
  expect(options()).toHaveLength(5);
  options()[3]?.click();
  await flush();
  expect(chosen).toEqual(['Sales']);
});

test('a name that is not in the organization any more is still shown', async () => {
  const { field } = await show('Di');
  expect(field.value).toBe('Di');
});
