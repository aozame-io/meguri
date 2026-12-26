import type { Diagram } from '@meguri-dev/core';

/** The file with another one of the stories of a screen before the others: that one is shown. */
export function withStory({ pages, ...diagram }: Diagram, screen: string, story: string): Diagram {
  return {
    ...diagram,
    pages: pages.map((page) => ({
      ...page,
      things: page.things.map((thing) =>
        thing.id === screen
          ? {
              ...thing,
              data: thing.data?.map((datum) =>
                datum.name === 'screen' ? { ...datum, value: story } : datum,
              ),
            }
          : thing,
      ),
    })),
  };
}
