import { DESIGNS } from './designs';
/** The drawings to begin with. They are a file of their own, which is read when somebody asks for them. */
import { FLOWS } from './flows';
import { PLANS } from './plans';
import { SCREEN_FLOW } from './screenFlow';
import { SCREENS } from './screens';
import { SOFTWARE } from './software';
import type { Template } from './template';

export const TEMPLATES: readonly Template[] = [
  SCREEN_FLOW,
  ...SCREENS,
  ...FLOWS,
  ...SOFTWARE,
  ...DESIGNS,
  ...PLANS,
];
