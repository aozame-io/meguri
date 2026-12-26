/** How a play function ended, as soroe tells it. */
import { expect, test } from 'bun:test';

import type { PlayEnd } from '@soroe/soroe/preview-api';

import { failureOf } from '../src/walk';

test.each<[PlayEnd, string | undefined]>([
  [{ status: 'passed' }, undefined],
  [{ status: 'failed', error: 'No button\n\n<body>' }, 'No button'],
  [{ status: 'stopped', error: 'Not drawn' }, 'Not drawn'],
])('%p', (end, line) => {
  expect(failureOf(end)).toBe(line);
});
