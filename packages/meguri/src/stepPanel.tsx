/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import {
  type StepChange,
  type WorkflowLine,
  type WorkflowStep,
  ThingId,
  sure,
} from '@meguri-dev/core';
import { stepOf } from '@meguri-dev/core/internal';

import { useState } from '#jsx';
import { Heading, Muted, RowButton } from '#najimu-ui';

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
      <Heading level={3} className={s['title']}>
        {title}
      </Heading>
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

/** What the app says is wrong: of what is chosen, or of all, where a press goes there. */
function Problems({ editor, commands, words }: FormatPanelProps) {
  const [only, second] = editor.selection();
  const all = commands.problems();
  const own = only === undefined ? all : all.filter(({ on }) => on === only);
  if (own.length === 0 || second !== undefined) return null;
  return (
    <section className={s['part']} aria-label={words.problems}>
      <Heading level={3} className={s['title']}>
        {words.problems}
      </Heading>
      <ul className={s['problems']}>
        {own.map(({ text, on }, at) => (
          // Two may say the same
          // eslint-disable-next-line react/no-array-index-key
          <li key={at}>
            {on === undefined || on === only ? (
              text
            ) : (
              <RowButton
                size="s"
                title={text}
                onClick={() => {
                  editor.select([sure(ThingId, on)]);
                  commands.show();
                }}
              />
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The format panel where the app has workflows: a step looks as its kind says, so there is only what the app asks of it. */
export function StepPanel({
  workflow,
  ...props
}: FormatPanelProps & { workflow: WorkflowOptions }) {
  const { editor, commands, words, math, onSoft } = props;
  const [, setVersion] = useState(0);
  const chosen = commands.chosenStep();
  if (chosen !== undefined)
    return (
      <>
        <Problems {...props} />
        <Settings
          key={chosen.id}
          chosen={chosen}
          workflow={workflow}
          words={words}
          change={(to) => {
            commands.changeStep(chosen.id, to);
            // Not only with the next frame: by then React has put the text of before back into a field with a `value`
            setVersion((version: number) => version + 1);
          }}
        />
      </>
    );
  const all = editor.chosen();
  if (all.some((thing) => stepOf(thing) === undefined && thing.kind !== 'line'))
    return (
      <>
        <Problems {...props} />
        <FormatPanel {...props} />
      </>
    );
  return (
    <>
      <Problems {...props} />
      {all.length === 0 ? (
        <PagePart editor={editor} commands={commands} words={words} math={math} onSoft={onSoft} />
      ) : null}
      <ArrangePart commands={commands} words={words} />
      <LayoutPart editor={editor} commands={commands} words={words} />
    </>
  );
}
