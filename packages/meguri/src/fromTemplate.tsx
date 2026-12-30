/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Stage } from '@meguri-dev/core';
import { type Language, TEMPLATE_KINDS } from '@meguri-dev/core/internal';

import { useRef } from '#jsx';
import { Button, Dialog, DialogActions, Heading } from '#najimu-ui';

import { begin, isBare, useOurs } from './ours';
import { OurCard } from './ourTemplates';
import { SetPlans } from './setPlans';
import type { Insert } from './templateCard';
import type { DiagramWords } from './words';

import s from './templates.module.css';

export type FromTemplateProps = {
  /** What the item of the menu names to open it. */
  id: string;
  stage: Stage;
  words: DiagramWords;
  language: Language;
  /** Whether it was opened yet: before that the pictures are not drawn. */
  shown: boolean;
};

/** A window with drawings to begin with, which puts the one that is pressed on the page. */
export function FromTemplate({ id, stage, words, language, shown }: FromTemplateProps) {
  const ref = useRef<HTMLDivElement>(null);
  const ours = useOurs(shown);
  const insert: Insert = (things) => {
    begin(stage, things);
    ref.current?.closest('dialog')?.close();
  };
  return (
    <Dialog
      id={id}
      title={words.fromTemplate}
      description={isBare(stage) ? undefined : words.fromTemplateHint}
      wide
    >
      <div ref={ref} className={s['templates']}>
        {shown
          ? TEMPLATE_KINDS.map((kind) => (
              <section key={kind} aria-label={words.templateKinds[kind]}>
                <Heading level={3} className={s['title']}>
                  {words.templateKinds[kind]}
                </Heading>
                <ul className={s['cards']}>
                  {ours
                    .filter((template) => template.kind === kind)
                    .map((template) => (
                      <OurCard
                        key={template.words[language][0]}
                        template={template}
                        language={language}
                        stage={stage}
                        insert={insert}
                      />
                    ))}
                </ul>
                {kind === 'software' ? (
                  <SetPlans words={words} stage={stage} insert={insert} />
                ) : null}
              </section>
            ))
          : null}
      </div>
      <DialogActions>
        <Button closes={id}>{words.cancel}</Button>
      </DialogActions>
    </Dialog>
  );
}
