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

/** A color of the app, as `#rrggbb`, and what it is called. */
export type ColorChoice = { value: string; name: string };
/** What the app gives to choose from. */
export type Offers = {
  colors?: readonly ColorChoice[];
  fonts?: readonly string[];
  iconSets?: readonly IconSet[];
  defaultOpenShapes?: readonly string[];
  onOpenShapesChange?: (names: readonly string[]) => void;
  /** What alone can be put on the page. */
  only?: 'database' | undefined;
  /** The one that the words are in. */
  locale?: string;
};
type Swatch = { value: string; title: string };
/** Those of the app, or ours. */
export const swatchesOf = ({
  offers,
  colorNames,
}: Pick<DiagramWords, 'offers' | 'colorNames'>): Swatch[] =>
  offers?.colors?.map(({ value, name }) => ({ value, title: name })) ??
  COLORS.map(({ value, name }) => ({ value, title: colorNames[name] }));

/** How many there is room for beside the text. */
const FEW = 8;
/** The colors for letters: our strong ones, or the first of the app. */
export const letterSwatchesOf = (words: DiagramWords): Swatch[] =>
  words.offers?.colors === undefined
    ? swatchesOf(words).slice(-FEW)
    : swatchesOf(words).slice(0, FEW);
