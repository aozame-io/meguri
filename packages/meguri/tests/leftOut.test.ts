/** What is told of a text of SQL that did not come into the drawing. */
import { expect, test } from 'bun:test';

import { absentIn, othersIn } from '../src/leftOut';

const TEXT = `CREATE TABLE orders (id int PRIMARY KEY, total int CHECK (total > 0),
  customer_id int REFERENCES customers (id));`;

test('a table that a key points to and that is not there is told by its name', () => {
  expect(absentIn(TEXT)).toEqual(['customers']);
  expect(othersIn(TEXT)).toEqual(['CHECK (1)']);
});
test('nothing is told once it is there, nor of another text', () => {
  expect(absentIn(`${TEXT} CREATE TABLE customers (id int PRIMARY KEY);`)).toEqual([]);
  expect(absentIn('flowchart LR\na --> b')).toEqual([]);
});
