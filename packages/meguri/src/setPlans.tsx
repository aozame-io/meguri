/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { type SetPart, type SetPlan, type Stage, NO_THING } from '@meguri-dev/core';
import { drawnBy, partThings, routeFor } from '@meguri-dev/core/internal';

import { useEffect, useMemo } from '#jsx';
import { Heading } from '#najimu-ui';

import { pictured } from './keptDrawing';
import { Card, type Insert } from './templateCard';
import { useIconSets } from './useIconSets';
import type { DiagramWords } from './words';

import s from './templates.module.css';

type PlanCardProps = { plan: SetPlan; parts: readonly SetPart[]; stage: Stage; insert: Insert };
function PlanCard({ plan, parts, stage, insert }: PlanCardProps) {
  const read = useMemo(
    () => pictured(drawnBy(plan.name, (home) => partThings(plan, parts, home))),
    [plan, parts],
  );
  return (
    <Card
      name={plan.name}
      read={read}
      onPick={() => {
        // It gets into a layer when it is put there
        const home = { layer: NO_THING, route: routeFor(stage.editor.diagram()) };
        insert(partThings(plan, parts, home));
      }}
    />
  );
}

type SetPlansProps = { words: DiagramWords; stage: Stage; insert: Insert };
/** The drawings that come with the sets of the app, such as those of a cloud. They are read when the window is opened. */
export function SetPlans({ words, stage, insert }: SetPlansProps) {
  const { all, read } = useIconSets(words.offers?.iconSets, words.offers?.locale);
  useEffect(() => {
    all.forEach(({ set }) => read(set));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once: what could not be read is tried with the next search in the list
  }, []);
  return all.map(({ set, parts }) => {
    const plans = typeof parts === 'string' ? [] : parts.filter((part) => part.kind === 'plan');
    if (typeof parts === 'string' || plans.length === 0) return null;
    return (
      <section key={set.name} aria-label={set.name}>
        <Heading level={3} className={s['title']}>
          {set.name}
        </Heading>
        <ul className={s['cards']}>
          {plans.map((plan) => (
            <PlanCard key={plan.id} plan={plan} parts={parts} stage={stage} insert={insert} />
          ))}
        </ul>
      </section>
    );
  });
}
