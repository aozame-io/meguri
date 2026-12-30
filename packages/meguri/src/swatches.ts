import type { IconSet } from '@meguri-dev/core';

import type { DiagramWords } from './words';

/** The colors that are offered first: a soft and a strong one of each, which can be told apart in print. */
const COLORS = [
  { value: '#ffffff', name: 'white' },
  { value: '#e8eaed', name: 'lightGray' },
  { value: '#fdeccf', name: 'lightOrange' },
  { value: '#fbf3c0', name: 'lightYellow' },
  { value: '#d8f0dc', name: 'lightGreen' },
  { value: '#d6e8fb', name: 'lightBlue' },
  { value: '#e6defa', name: 'lightPurple' },
  { value: '#fadcdf', name: 'lightRed' },
  { value: '#000000', name: 'black' },
  { value: '#5f6673', name: 'gray' },
  { value: '#b45f06', name: 'orange' },
  { value: '#8a6d00', name: 'yellow' },
  { value: '#1e7a3c', name: 'green' },
  { value: '#1f5fbf', name: 'blue' },
  { value: '#6b3fc4', name: 'purple' },
  { value: '#c0303d', name: 'red' },
] as const;
export type ColorName = (typeof COLORS)[number]['name'];

/** What the app gives to choose from. */
export type Offers = {
  iconSets?: readonly IconSet[];
  defaultOpenShapes?: readonly string[];
  onOpenShapesChange?: (names: readonly string[]) => void;
  /** The one that the words are in. */
  locale?: string;
};
/** How many there is room for beside the text. */
const FEW = 8;
type Swatch = { value: string; title: string };
export const swatchesOf = ({ colorNames }: Pick<DiagramWords, 'colorNames'>): Swatch[] =>
  COLORS.map(({ value, name }) => ({ value, title: colorNames[name] }));

/** The soft ones, for cells: a text can be read on each of them. */
export const softSwatchesOf = (words: DiagramWords): Swatch[] => swatchesOf(words).slice(1, FEW);

/** The colors for letters: the strong ones. */
export const letterSwatchesOf = (words: DiagramWords): Swatch[] => swatchesOf(words).slice(-FEW);
