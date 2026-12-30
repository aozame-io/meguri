import type { Diagram, Formulas, Screens, Stage } from '@meguri-dev/core';

import { drawnPages } from './drawnPages';

/** What it began with: an edit of the app in between does not start it again. */
export type Presented = {
  diagram: Diagram;
  page: string;
  screens: Screens | undefined;
  formulas: Formulas | undefined;
  whitePaper: boolean;
  /** When it began, in milliseconds: the speaker sees how long ago that is. */
  since: number;
};
export const presented = (
  { editor }: Stage,
  screens: Screens | undefined,
  page: string = editor.page().id,
): Presented => ({
  since: Date.now(),
  diagram: drawnPages(editor.diagram(), 0).diagram,
  page,
  screens,
  formulas: editor.formulas(),
  whitePaper: editor.state().whitePaper,
});
