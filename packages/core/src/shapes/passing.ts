import { holdsBox } from '../canvas/geometry';
/** One scenario of a flow stands out: what it does not pass is drawn faintly. The drawing itself stays as it is. */
import { allLogoed } from '../logos';
import type { Page, Shape, Thing } from '../model';
import { withBorrowed } from './borrowing';
import { around, familyOf } from './place';
import { ruledThings, styled } from './ruling';

type Things = Page['things'];
const FAINT = [['opacity', '20']] as const;
const [SCENARIOS, SCREEN, REASON, BRANCH] = ['scenarios', 'screen', 'noStoryReason', 'rhombus'];

const known = ({ data }: Thing, name: string | undefined): string =>
  data?.find((datum) => datum.name === name)?.value ?? '';
/** What a thing says itself; `undefined` when it says nothing of scenarios. */
function saysOf(thing: Thing, scenario: string): boolean | undefined {
  const names = known(thing, SCENARIOS);
  if (names.trim() === '') return undefined;
  return names.split(',').some((name) => name.trim() === scenario);
}
const isStep = (shape: Shape): boolean =>
  shape.shape === BRANCH || [SCENARIOS, SCREEN, REASON].some((name) => known(shape, name) !== '');
const area = ({ box }: Shape): number => box.width * box.height;

/** The ids of the shapes and lines that the scenario passes, and of those that belong to no screen. */
function passed(things: Things, scenario: string): ReadonlySet<string> {
  const family = familyOf(things);
  const shapes = things.filter((thing) => thing.kind === 'shape');
  const steps = shapes.filter(
    (shape) => isStep(shape) && around(family, shape).every(({ kind }) => kind !== 'shape'),
  );
  /** The screen or branch that a shape is or belongs to, as a button does; none for a note beside them. */
  const stepOf = (shape: Shape): Shape | undefined => {
    const [outer = shape] = around(family, shape)
      .filter((thing) => thing.kind === 'shape')
      .toReversed();
    if (steps.includes(outer)) return outer;
    const [under] = steps
      .filter((step) => area(step) > area(outer) && holdsBox(step.box, outer.box))
      .toSorted((a, b) => area(a) - area(b));
    return under;
  };
  const shapeAt = (id: string | undefined): Shape | undefined => {
    const thing = family.byId.get(id ?? '');
    return thing?.kind === 'shape' ? thing : undefined;
  };
  // Where only the lines say what passes them, the screens at their ends go along
  const reached = new Set(
    things.flatMap((thing) => {
      if (thing.kind !== 'line' || saysOf(thing, scenario) !== true) return [];
      return [thing.from.thing, thing.to.thing].flatMap((id) => {
        const end = shapeAt(id);
        return end === undefined ? [] : [stepOf(end)?.id];
      });
    }),
  );
  const isPassed = (shape: Shape): boolean => {
    const own = saysOf(shape, scenario);
    if (own !== undefined) return own;
    const step = stepOf(shape);
    return step === undefined || (saysOf(step, scenario) ?? reached.has(step.id));
  };
  const isEnd = (id: string | undefined): boolean => {
    const end = shapeAt(id);
    return end === undefined || isPassed(end);
  };
  return new Set(
    things.flatMap((thing) => {
      const is =
        thing.kind === 'shape'
          ? isPassed(thing)
          : thing.kind === 'layer' ||
            (saysOf(thing, scenario) ?? (isEnd(thing.from.thing) && isEnd(thing.to.thing)));
      return is ? [thing.id] : [];
    }),
  );
}

/** The same one each time, or it would be drawn anew all the time. */
const faint = new WeakMap<Thing, Thing>();
const pages = new WeakMap<Things, { scenario: string; things: Things }>();
/** The things as they look: with the rules of the page and the logos that they name, but for those that the scenario does not pass. */
export const fainter = (page: Page, scenario: string | undefined): Things =>
  allLogoed(withBorrowed(byRules(page, scenario)));
function byRules(page: Page, scenario: string | undefined): Things {
  const ruled = ruledThings(page);
  if (scenario === undefined) return ruled;
  const before = pages.get(ruled);
  if (before?.scenario === scenario) return before.things;
  const stays = passed(page.things, scenario);
  const next = ruled.map((thing) => {
    if (thing.kind === 'layer' || stays.has(thing.id)) return thing;
    const made = faint.get(thing) ?? styled(thing, FAINT);
    faint.set(thing, made);
    return made;
  });
  pages.set(ruled, { scenario, things: next });
  return next;
}
