/** What a link does in the drawing, one step after the other, as the panel has it. The steps are kept as the file has them. */
import type { Step } from '@meguri-dev/core/internal';

/** The kinds that the panel makes. The others stay in the link, and can be moved and taken away. */
export const STEP_KINDS = [
  'highlight',
  'toggle',
  'show',
  'hide',
  'fadeIn',
  'fadeOut',
  'opacity',
  'style',
  'scroll',
  'wait',
  'next',
  'previous',
] as const;
export type StepKind = (typeof STEP_KINDS)[number];
export const isStepKind = (name: string): name is StepKind =>
  STEP_KINDS.some((kind) => kind === name);
type Fields = Readonly<Record<string, unknown>>;
const isFields = (value: unknown): value is Fields =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** The name of what the step does in the file, which is beside the word that it begins with the one before. */
export const nameOf = (step: Step): string =>
  Object.keys(step).find((key) => key !== 'immediate') ?? '';
export function kindOf(step: Step): StepKind | undefined {
  const name = nameOf(step);
  const to = name === 'page' ? step[name] : name;
  return typeof to === 'string' && isStepKind(to) ? to : undefined;
}
export const fieldsOf = (step: Step): Fields => {
  const fields = step[nameOf(step)];
  return isFields(fields) ? fields : {};
};
export const withFields = (step: Step, fields: Fields): Step => ({
  ...step,
  [nameOf(step)]: { ...fieldsOf(step), ...fields },
});

const AIMS = ['cells', 'layers', 'tags', 'tagsMatch', 'excludeCells'];
const ALL = { cells: ['*'] };
const START: Readonly<Partial<Record<StepKind, Fields>>> = {
  highlight: { color: '#00ff00', duration: 1000 },
  opacity: { value: 0.3 },
  style: { key: 'fillColor', value: '#ffd966' },
  scroll: { smooth: true },
};
/** A step of that kind, for the same things as the one that it takes the place of. */
export function stepOf(kind: StepKind, before?: Step): Step {
  const together = before?.['immediate'] === true ? { immediate: true } : {};
  if (kind === 'next' || kind === 'previous') return { page: kind, ...together };
  if (kind === 'wait') return { wait: 500 };
  const kept = Object.entries(before === undefined ? {} : fieldsOf(before)).filter(([key]) =>
    AIMS.includes(key),
  );
  const aim = kept.length === 0 ? ALL : Object.fromEntries(kept);
  return { [kind]: { ...aim, ...START[kind] }, ...together };
}

/** What a step is for, when that is one thing, one tag or all; nothing for more than the panel can say. */
export function aimOf(step: Step): string | undefined {
  const fields = fieldsOf(step);
  const all = AIMS.flatMap((key) => {
    const value = fields[key];
    return Array.isArray(value) ? value.map((one: unknown) => `${key} ${String(one)}`) : [];
  });
  const [only] = all;
  return all.length === 1 && only !== undefined && /^(?:cells|tags) /u.test(only)
    ? only
    : undefined;
}
export function withAim(step: Step, aim: string): Step {
  const [key = '', ...rest] = aim.split(' ');
  const others = Object.entries(fieldsOf(step)).filter(([name]) => !AIMS.includes(name));
  return { ...step, [nameOf(step)]: { [key]: [rest.join(' ')], ...Object.fromEntries(others) } };
}
