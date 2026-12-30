/** The comments of a schema that say what a table or a column is for. */
import type { Span } from './nodes';
import { remark } from './spelling';
import { notedIn, tokensIn } from './tokens';

/** A note as it is when it is read again. */
export function noteBack(note: string): string {
  const said = remark(note);
  return said === '' ? '' : (tokensIn(`${said}x`)[0]?.note ?? '');
}
/**
 * The text before something that a note belongs to, with another note in it. `at` is where the old comment stands there.
 * Its lines that begin with `@` are none of the note, and stay.
 */
export function withNote(before: string, at: Span | undefined, note: string): string {
  const old = at === undefined ? '' : before.slice(at.start, at.end);
  const signs = [...old.matchAll(/^[\s/*]*(?<sign>@.*?)\s*(?:\*\/)?$/gmu)].map(
    ({ groups }) => groups?.['sign'] ?? '',
  );
  const said = remark(note).trim();
  const start = at?.start ?? before.length;
  const line = /(?:^|\n)(?<space>[^\S\n]*)$/u.exec(before.slice(0, start))?.groups?.['space'];
  const space = line ?? '';
  if (signs.length > 0) {
    const all = [notedIn(said.slice('/**'.length, -'*/'.length)), ...signs].filter(
      (one) => one !== '',
    );
    const lines = all.map((one) => `${space} * ${one}\n`).join('');
    return `${before.slice(0, start)}/**\n${lines}${space} */${before.slice(at?.end)}`;
  }
  if (at !== undefined && said !== '') return before.slice(0, start) + said + before.slice(at.end);
  if (at !== undefined)
    return before.slice(0, start) + before.slice(at.end).replace(/^[^\S\n]*\n?[^\S\n]*/u, '');
  if (said === '') return before;
  return `${before}${said}${line === undefined ? ' ' : `\n${space}`}`;
}
