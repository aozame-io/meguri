/** The drawing that is looked at, for the lists above it. */
import type { Diagram } from '@meguri-dev/core';

import type { Viewer } from '../../core/src/viewer/viewer';

export type Listed = Pick<Diagram, 'pages'>;
export type Look = {
  readonly viewer: Viewer;
  readonly drawing: Listed;
  /** Brings a thing into sight, or without one only its page. */
  readonly goTo: (page: string, id: string | undefined) => void;
};
export function lookOf(viewer: Viewer, drawing: Listed): Look {
  return {
    viewer,
    drawing,
    goTo(page, id) {
      const at = Math.max(
        0,
        drawing.pages.findIndex((one) => one.id === page),
      );
      if (id === undefined) viewer.show(at);
      else viewer.goTo({ page: at, id });
    },
  };
}
