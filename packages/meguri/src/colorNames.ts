/** The colors with a name, as the fields for colors offer them. */
import type { Color, Commands, Editor } from '@meguri-dev/core';

export type ColorPlace = {
  editor: Editor;
  commands: Commands;
  /** What of the chosen things has the color. */
  part: 'fill' | 'stroke' | 'color';
};
type Named = { id: Parameters<Commands['applyStyle']>[1]; name: string; color: Color };

const listed = ({ colors }: ReturnType<Commands['styles']>, kit = ''): Named[] =>
  colors.map(({ id, name, color }) => ({ id, name: `${name}${kit}`, color }));
/** Those that the drawing has, and those of its kits. */
export const namedIn = ({ editor, commands }: Omit<ColorPlace, 'part'>): Named[] => [
  ...listed(commands.styles()),
  ...(editor.diagram().kits ?? []).flatMap(({ name, styles }) => listed(styles, ` (${name})`)),
];
/** The one that the chosen things go by. */
export const namedNow = ({ editor, part }: Pick<ColorPlace, 'editor' | 'part'>) => {
  const first = editor.chosen().find(({ kind }) => kind !== 'layer');
  return first === undefined || first.kind === 'layer' ? undefined : first.styled?.[part];
};
export const colorNameNow = (place: ColorPlace): string | undefined => {
  const now = namedNow(place);
  return now === undefined ? undefined : namedIn(place).find(({ id }) => id === now)?.name;
};
