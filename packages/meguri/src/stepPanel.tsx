/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { StepChange, WorkflowLine, WorkflowStep } from '@meguri-dev/core';
import { stepOf } from '@meguri-dev/core/internal';

import { Muted } from '#najimu-ui';

import { ArrangePart } from './arrangePart';
import { TextRow } from './fields';
import { FormatPanel, type FormatPanelProps } from './formatPanel';
import { PagePart } from './formatParts';
import { LayoutPart } from './layoutPart';
import type { DiagramWords } from './words';
import type { WorkflowOptions } from './workflow';

import s from './panel.module.css';

type SettingsProps = {
  chosen: WorkflowStep | WorkflowLine;
  workflow: WorkflowOptions;
  words: DiagramWords;
  change: (change: StepChange) => void;
};
/** What the app wants to know of a step or a line. */
function Settings({ chosen, workflow, words, change }: SettingsProps) {
  const kind = 'kind' in chosen ? chosen.kind : undefined;
  const known = workflow.steps.find(({ name }) => name === kind);
  const title = known?.title ?? kind ?? words.stepLine;
  const names = Object.keys({ ...known?.data, ...chosen.data });
  // Nothing from the app: it asks nothing here
  const settings = workflow.settings && (workflow.settings(chosen, change) ?? null);
  return (
    <section className={s['part']} aria-label={title}>
      <h3 className={s['title']}>{title}</h3>
      {settings ??
        (settings === null || names.length === 0 ? (
          <Muted>{words.noStepSettings}</Muted>
        ) : (
          names.map((name) => (
            <TextRow
              key={name}
              mayBeEmpty
              label={name}
              value={chosen.data[name] ?? ''}
              onChange={(value) => change({ data: { [name]: value } })}
            />
          ))
        ))}
    </section>
  );
}

/** The format panel where the app has workflows: a step looks as its kind says, so there is only what the app asks of it. */
export function StepPanel({
  workflow,
  ...props
}: FormatPanelProps & { workflow: WorkflowOptions }) {
  const { editor, commands, words, math } = props;
  const chosen = commands.chosenStep();
  if (chosen !== undefined)
    return (
      <Settings
        key={chosen.id}
        chosen={chosen}
        workflow={workflow}
        words={words}
        change={(to) => commands.changeStep(chosen.id, to)}
      />
    );
  const all = editor.chosen();
  if (all.some((thing) => stepOf(thing) === undefined && thing.kind !== 'line'))
    return <FormatPanel {...props} />;
  return (
    <>
      {all.length === 0 ? <PagePart editor={editor} words={words} math={math} /> : null}
      <ArrangePart commands={commands} words={words} />
      <LayoutPart commands={commands} words={words} />
    </>
  );
}
