/** What `.drawio` has no place for on a page, written on its outermost cell. */
import type { Page } from '../model';
import { withCellsIn } from './cells';
import { withCommentsIn } from './comments';
import { withMeasuresIn } from './handover';
import { withOpeningIn } from './opening';
import { withFolderIn } from './pageFolder';
import { withGuidesIn } from './pageGuides';
import { withRulesIn } from './rules';
import { withNotesIn, withSlideIn } from './slides';
import type { XmlElement } from './xml';

export function withPageIn(outermost: XmlElement, page: Page, model: XmlElement): XmlElement {
  const measured = withMeasuresIn(outermost, page.measures);
  const ruled = withGuidesIn(withRulesIn(measured, page.rules), page.guides);
  const slide = withSlideIn(withCommentsIn(ruled, page.comments), page.slide, model);
  return withOpeningIn(
    withFolderIn(withNotesIn(withCellsIn(slide, page.cells), page.notes), page.folder),
    page.opening,
  );
}
