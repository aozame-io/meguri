/** The screens in the list of shapes. The first is only a name yet, for a flow that is drawn quickly. */
import { FRAME, NAMED_SCREEN, SECTION } from '@meguri-dev/core/internal';

export const SCREENS: readonly string[] = [
  NAMED_SCREEN,
  'phoneScreen',
  'tabletScreen',
  'desktopScreen',
  'paperFrame',
  'dialogScreen',
  FRAME,
  SECTION,
];
