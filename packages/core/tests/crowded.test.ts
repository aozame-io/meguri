/** Texts that lie on something else: the check tells of them, and a new shape is put where there are none. */
import { describe, expect, test } from 'bun:test';

import { checkFile } from '../src/index';
import { CROWDED } from './crowded';

const fileOf = (things: readonly unknown[]): string =>
  JSON.stringify({ type: 'meguri', version: 1, pages: [{ id: 'p', name: 'P', things }] });
const saidOf = async (things: readonly unknown[]): Promise<string[]> => {
  const { findings } = await checkFile(fileOf(things), 'plan.megu');
  return findings.map(({ ids, text }) => `${ids.join(' ')}: ${text}`);
};

describe.each(CROWDED)('$name', ({ things, added, bad, lines }) => {
  test('is fine before', async () => {
    expect(await saidOf(things)).toEqual([]);
  });
  test('the check sees what cannot be read', async () => {
    const said = await saidOf([...things, { ...added, box: bad }, ...lines]);
    expect(said.some((one) => one.includes('text of'))).toBe(true);
    expect(said).toMatchSnapshot();
  });
  test('without a place, it gets one where all can be read', async () => {
    // Coming in where another goes out can be read, and is only told
    const said = await saidOf([...things, added, ...lines]);
    expect(said.filter((one) => !one.endsWith('begins where the first ends'))).toEqual([]);
  });
});
