/** The kinds of the list of shapes: those that are seen at once, and those for one trade each, which wait at its end. */
import { type Kind, OFFERED } from './offered';

const FEW: ReadonlySet<Kind> = new Set<Kind>([
  'bpmn',
  'cluster',
  'plan',
  'circuit',
  'lean',
  'arrows',
  'signs',
]);
export const OFTEN = OFFERED.filter(([kind]) => !FEW.has(kind));
export const SELDOM = OFFERED.filter(([kind]) => FEW.has(kind));
