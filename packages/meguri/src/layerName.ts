import type { Layer } from '@meguri-dev/core';
import { plain } from '@meguri-dev/core/internal';

import type { DiagramWords } from './words';

/** Its name, or else its number from the back. */
export const layerNameOf = (layer: Layer, at: number, words: DiagramWords): string => {
  const name = plain(layer.text);
  return name === '' ? words.layerName(at + 1) : name;
};
