/** How a play function ended, as soroe tells it. */
import { expect, test } from 'bun:test';

import { failureOf } from '../src/walk';

test.each([
  // Up to 0.1.0-alpha.9 it says nothing
  [undefined, undefined],
  [{ status: 'passed' }, undefined],
  [{ status: 'failed', error: 'No button\n\n<body>' }, 'No button'],
  [{ status: 'stopped', error: 'Not drawn' }, 'Not drawn'],
])('%p', (end, line) => {
  expect(failureOf(end)).toBe(line);
});
