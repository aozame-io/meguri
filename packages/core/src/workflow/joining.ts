/** Which steps a line may join, as the app says. */
import { NO_THING } from '../brands';
import type { Measure } from '../draw/text';
import type { Page } from '../model';
import { familyOf } from '../shapes/place';
import { newStep, roomFor } from './made';
import {
  stepAt,
  workflowIn,
  type StepKind,
  type WorkflowRules,
  type WorkflowStep,
} from './workflow';

type Ends = { readonly from: string | undefined; readonly to: string | undefined };
/** Tells of two things on the page whether a line may go from the one to the other. Only two steps can be refused. */
export function joinsIn(page: Page, rules: WorkflowRules | undefined): (ends: Ends) => boolean {
  const { joins } = rules ?? {};
  if (joins === undefined) return () => true;
  const family = familyOf(page.things);
  const steps = new Map(workflowIn(page).steps.map((step) => [step.id, step]));
  const at = (id: string | undefined): WorkflowStep | undefined =>
    steps.get(stepAt(family, id) ?? '');
  return ({ from, to }) => {
    const [first, second] = [at(from), at(to)];
    return first === undefined || second === undefined || joins(first, second);
  };
}

/** The kinds of steps that may come after a step. */
export function kindsAfter(rules: WorkflowRules, from: WorkflowStep, measure: Measure) {
  const { steps, joins } = rules;
  const asNew = (kind: StepKind): WorkflowStep => ({
    id: '',
    kind: kind.name,
    text: kind.title,
    data: kind.data ?? {},
    box: newStep(kind, NO_THING, roomFor(kind, kind.title, measure)).box,
  });
  return joins === undefined ? steps : steps.filter((kind) => joins(from, asNew(kind)));
}
