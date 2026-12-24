import { plain } from '../model';
import type { Main } from './linking';

/** What a component is called: its own name, or the first line that is written in it. */
export const nameOf = ({ shape, things }: Pick<Main, 'shape' | 'things'>): string | undefined => {
  const name = shape.component?.name.trim() ?? '';
  if (name !== '') return name;
  return things
    .map(({ text }) => plain(text).split('\n')[0]?.trim())
    .find((line) => line !== undefined && line !== '');
};
