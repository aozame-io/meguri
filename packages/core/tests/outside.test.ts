/** What comes from outside is checked where it comes in: what is too much of it, and what is no value at all. */
import { describe, expect, test } from 'bun:test';

import { DiagramError } from '../src/file/error';
import { readDiagram } from '../src/file/open';
import { box, color, list, number, point, string, thingId } from '../src/file/values';
import { MOST } from '../src/outside';

const refused = (read: () => unknown): DiagramError => {
  try {
    read();
  } catch (error) {
    if (error instanceof DiagramError) return error;
    throw error;
  }
  throw new Error('it was read');
};

describe('one value', () => {
  test('what is well formed comes through as it is', () => {
    expect(string('', 'a')).toBe('');
    expect(number(-0.5, 'a')).toBe(-0.5);
    expect(color(' #fff ', 'a')).toBe(color('#fff', 'a'));
    expect(point([MOST.far, -MOST.far], 'a')).toEqual({ x: MOST.far, y: -MOST.far });
    expect(box([1, 2, 0, 4], 'a')).toEqual({ x: 1, y: 2, width: 0, height: 4 });
  });
  test.each([Number.NaN, Infinity, -Infinity, '1', null])('%p is no number', (value) => {
    const error = refused(() => number(value, 'a.b'));
    expect(error.message).toBe('a.b has to be a number');
    expect(error.isTooLarge).toBe(false);
  });
  test('a place too far out, and a size below nothing, are told apart', () => {
    expect(refused(() => point([0, 2 * MOST.far], 'at')).message).toContain('numbers up to');
    expect(refused(() => box([0, 0, -1, 1], 'at')).message).toContain('a box with a size');
    expect(refused(() => box([0, 0, 1], 'at')).message).toContain('4 numbers');
  });
});

describe('too much', () => {
  test('of a text, a number or a list says so', () => {
    const long = 'a'.repeat(MOST.name + 1);
    expect(refused(() => thingId(long, 'id')).isTooLarge).toBe(true);
    expect(refused(() => number(1e300, 'n')).isTooLarge).toBe(true);
    const many = Array.from({ length: MOST.list + 1 });
    expect(refused(() => list(string)(many, 'l')).isTooLarge).toBe(true);
  });
  test('of a file is refused before it is read', async () => {
    const file = new Blob(['{}']);
    Object.defineProperty(file, 'size', { value: MOST.file + 1 });
    await expect(readDiagram(file)).rejects.toMatchObject({ isTooLarge: true });
  });
});
