import { later } from './later';
import type { SlideListProps } from './slideList';

/** The list of the slides, loaded with the first drawing that has some. */
export const SlideListLater = later<SlideListProps>(async () => {
  const loaded = await import('./slideList');
  return { View: loaded.SlideList };
});
