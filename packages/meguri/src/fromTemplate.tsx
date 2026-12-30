/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Stage } from '@meguri-dev/core';
import {
  drawnAlone,
  type Language,
  measuring,
  nameOf,
  routeFor,
  readTemplates,
  type Template,
  TEMPLATE_KINDS,
} from '@meguri-dev/core/internal';

import { useEffect, useRef, useState } from '#jsx';
import { Button, Dialog, DialogActions, Heading } from '#najimu-ui';

import { pictured, type Read } from './keptDrawing';
import { SetPlans } from './setPlans';
import { Card, type Insert } from './templateCard';
import type { DiagramWords } from './words';

import s from './templates.module.css';

/** Drawn once: the bar around the window is drawn again with every edit. */
const pictures = new WeakMap<readonly string[], Read>();
function pictureOf(template: Template, language: Language): Read {
  const words = template.words[language];
  const read = pictures.get(words) ?? pictured(drawnAlone(template, language));
  pictures.set(words, read);
  return read;
}

type OurCardProps = { template: Template; language: Language; stage: Stage; insert: Insert };
function OurCard({ template, language, stage, insert }: OurCardProps) {
  const pick = (): void => {
    const { editor } = stage;
    insert(
      template.draw(template.words[language], {
        layer: editor.layer(),
        route: routeFor(editor.diagram()),
        measure: measuring(document),
      }),
    );
  };
  return (
    <Card name={nameOf(template, language)} read={pictureOf(template, language)} onPick={pick} />
  );
}

/** Ours. They are read when the window is opened. */
function useOurs(isAsked: boolean): readonly Template[] {
  const [ours, setOurs] = useState<readonly Template[]>([]);
  useEffect(() => {
    if (!isAsked) return undefined;
    let isNow = true;
    const load = async (): Promise<void> => {
      const read = await readTemplates();
      if (isNow) setOurs(read);
    };
    void load();
    return () => {
      isNow = false;
    };
  }, [isAsked]);
  return ours;
}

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
    stage.commands.stampBelow(things);
    stage.commands.fit();
    ref.current?.closest('dialog')?.close();
  };
  return (
    <Dialog id={id} title={words.fromTemplate} description={words.fromTemplateHint} wide>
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
