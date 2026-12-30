/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
/** Our drawings to begin with, as cards: in the window that has them all, and among the shapes that are looked for. */
import type { Stage } from '@meguri-dev/core';
import {
  drawnAlone,
  type Language,
  measuring,
  nameOf,
  routeFor,
  type Template,
} from '@meguri-dev/core/internal';

import { Heading } from '#najimu-ui';

import { pictured, type Read } from './keptDrawing';
import { begin } from './ours';
import { Card, type Insert } from './templateCard';
import { languageOf, type DiagramWords } from './words';

import p from './palette.module.css';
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
export function OurCard({ template, language, stage, insert }: OurCardProps) {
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

type FoundProps = { found: readonly Template[]; stage: Stage; words: DiagramWords; locale: string };
/** The drawings to begin with, below the shapes that were found. */
export function FoundTemplates({ found, stage, words, locale }: FoundProps) {
  const language = languageOf(locale);
  return found.length === 0 ? null : (
    <section className={p['found']} aria-label={words.templates}>
      <Heading level={3} className={p['title']}>
        {words.templates}
      </Heading>
      <ul className={s['cards']}>
        {found.map((template) => (
          <OurCard
            key={template.words[language][0]}
            template={template}
            language={language}
            stage={stage}
            insert={(things) => begin(stage, things)}
          />
        ))}
      </ul>
    </section>
  );
}
