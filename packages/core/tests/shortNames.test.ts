/** What is cut to a form is cut by a name, and a line that a brush drew has a form of 100,000 letters. */
import { expect, test } from 'bun:test';

import { cutTo } from '../src/draw/pictureMarks';

const nameOf = (edge: string, rule?: 'evenodd'): unknown => cutTo(edge, [], rule)[0]?.attrs['id'];
test('the name is short however long the form is, and goes by all of it', () => {
  const long = Array.from({ length: 9000 }, (_, i) => `L${String(i)} ${String(i % 7)}`).join('');
  expect(String(nameOf(`M0 0${long}`)).length).toBeLessThan(40);
  expect(nameOf(`M0 0${long}`)).toBe(nameOf(`M0 0${long}`));
  const names = ['M0 0L1 5', 'M0 0L1.5', 'M0 0L1-5', `M0 0${long}`, `M0 0${long}Z`].map((edge) =>
    nameOf(edge),
  );
  expect(new Set(names).size).toBe(5);
  // The same line around a hole and without one are two forms
  expect(nameOf('M0 0L1 5Z', 'evenodd')).not.toBe(nameOf('M0 0L1 5Z'));
});
