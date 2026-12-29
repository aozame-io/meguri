/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { OwnShape, Stage } from '@meguri-dev/core';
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
import { Button, Dialog, DialogActions } from '#najimu-ui';

import { NOTHING, opened, pictured, type Read } from './keptDrawing';
import { SetPlans } from './setPlans';
import { Card, type Insert } from './templateCard';
import type { DiagramWords } from './words';

import s from './templates.module.css';

function OwnCard({ template, insert }: { template: OwnShape; insert: Insert }) {
  const [read, setRead] = useState<Read>(NOTHING);
  useEffect(() => {
    let isNow = true;
    const open = async (): Promise<void> => {
      const next = await opened(template.drawing);
      if (isNow) setRead(next);
    };
    void open();
    return () => {
      isNow = false;
    };
  }, [template.drawing]);
  return <Card name={template.name} read={read} onPick={() => insert(read.things)} />;
}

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
  /** Those of the app. */
  own: readonly OwnShape[];
  /** Whether ours are left out. */
  onlyOwn: boolean;
  /** Whether it was opened yet: before that the pictures are not drawn. */
  shown: boolean;
};

/** A window with drawings to begin with, which puts the one that is pressed on the page. */
export function FromTemplate({
  id,
  stage,
  words,
  language,
  own,
  onlyOwn,
  shown,
}: FromTemplateProps) {
  const ref = useRef<HTMLDivElement>(null);
  const ours = useOurs(shown && !onlyOwn);
  const insert: Insert = (things) => {
    stage.commands.stampBelow(things);
    stage.commands.fit();
    ref.current?.closest('dialog')?.close();
  };
  return (
    <Dialog id={id} title={words.fromTemplate} description={words.fromTemplateHint} wide>
      <div ref={ref} className={s['templates']}>
        {!shown || own.length === 0 ? null : (
          <section aria-label={words.ownTemplates}>
            <h3 className={s['title']}>{words.ownTemplates}</h3>
            <ul className={s['cards']}>
              {own.map((template, at) => (
                // Two may have the same name and drawing
                // eslint-disable-next-line react/no-array-index-key
                <OwnCard key={at} template={template} insert={insert} />
              ))}
            </ul>
          </section>
        )}
        {shown && !onlyOwn
          ? TEMPLATE_KINDS.map((kind) => (
              <section key={kind} aria-label={words.templateKinds[kind]}>
                <h3 className={s['title']}>{words.templateKinds[kind]}</h3>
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
