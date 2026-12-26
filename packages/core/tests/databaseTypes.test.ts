/** The types of columns, and the names that each database has for them. */
import { describe, expect, test } from 'bun:test';

import type { ColumnText } from '../src/database/row';
import { DIALECTS, typeIn, typeToRefer, typeWord, valueIn } from '../src/database/types';

describe('types', () => {
  test('are one type by whatever name', () => {
    expect(['INTEGER', 'int4', 'serial', 'int(11)'].map(typeWord)).toEqual([
      'int',
      'int',
      'int',
      'int',
    ]);
    expect(typeWord('Numeric(3)')).toBe('decimal');
    expect([typeToRefer('bigserial'), typeToRefer('uuid')]).toEqual(['bigint', 'uuid']);
  });
  const inAll = (type: string, more: Partial<ColumnText> = {}): string[] =>
    DIALECTS.map((dialect) => {
      const found = typeIn(dialect, { keys: [], name: 'a', type, ...more });
      return `${found.type}${found.countsUp ? '+' : ''}`;
    });
  test('have another name in each database', () => {
    expect(inAll('')).toEqual(['text', 'varchar(255)', 'text']);
    expect(inAll('uuid')).toEqual(['uuid', 'char(36)', 'uuid']);
    expect(inAll('datetime')).toEqual(['timestamp', 'datetime', 'datetime']);
    expect(inAll('timestamp with time zone')[1]).toBe('timestamp');
    expect(inAll('tinyint(1)')).toEqual(['boolean', 'tinyint(1)', 'tinyint']);
    expect(inAll('bigint(20)')).toEqual(['bigint', 'bigint(20)', 'bigint']);
    expect(inAll('character varying(20)')[1]).toBe('varchar(20)');
    expect(inAll('my_type')).toEqual(['my_type', 'my_type', 'my_type']);
  });
  test('that count up', () => {
    expect(inAll('bigserial', { keys: ['PK'] })).toEqual(['bigserial', 'bigint+', 'INTEGER+']);
    expect(inAll('bigint', { keys: ['PK'], standard: 'auto_increment' })).toEqual([
      'bigint+',
      'bigint+',
      'INTEGER+',
    ]);
  });
  test('and the values for them', () => {
    const all = (value: string, type = 'int') => DIALECTS.map((one) => valueIn(one, value, type));
    expect(all("'new'::text", 'text')).toEqual(["'new'::text", "('new')", "'new'"]);
    expect(all('now()')).toEqual(['now()', 'now()', 'CURRENT_TIMESTAMP']);
    expect(all('gen_random_uuid()')).toEqual([
      'gen_random_uuid()',
      '(uuid())',
      '(gen_random_uuid())',
    ]);
  });
});
