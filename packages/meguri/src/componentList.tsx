/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { type Diagram, type Stage, type Thing, NO_THING } from '@meguri-dev/core';
import { componentsOf, type Listed } from '@meguri-dev/core/internal';

import { Heading, Tool } from '#najimu-ui';

import { dragIn } from './dragIn';
import type { ClickEvent, OnAdded, PressEvent } from './events';
import { pictured } from './keptDrawing';
import type { DiagramWords } from './words';

import s from './palette.module.css';

const seen = (thing: Thing): Thing => ({ ...thing, hidden: false });

const pictures = new WeakMap<Listed, string>();
/** The list is drawn after each edit, and a component is mostly as it was. */
function pictureOf(listed: Listed, diagram: Diagram): string {
  const before = pictures.get(listed);
  if (before !== undefined) return before;
  const page = diagram.pages.find(({ id }) => id === listed.page);
  if (page === undefined) return '';
  const inside = new Set(listed.things.map(({ id }) => id));
  const layers = page.things.filter(({ kind }) => kind === 'layer');
  const [layer] = layers;
  const things = listed.things.map((thing) =>
    inside.has(thing.parent ?? NO_THING) ? thing : { ...thing, parent: layer?.id },
  );
  const { picture } = pictured({
    pages: [{ ...page, background: undefined, things: [...layers.map(seen), ...things] }],
    kept: undefined,
  });
  pictures.set(listed, picture);
  return picture;
}

export type ComponentListProps = {
  stage: Stage;
  words: DiagramWords;
  onAdded: OnAdded;
};
/** The components of a drawing, each to be pressed or dragged onto the page. */
export function ComponentItems(props: ComponentListProps & { diagram: Diagram }) {
  const { diagram, stage, words, onAdded } = props;
  return (
    <ul className={s['own-list']}>
      {componentsOf(diagram).map((one) => {
        const name = one.name ?? words.unnamedComponent;
        return (
          <li key={one.id} className={s['own']}>
            <Tool
              className={s['own-shape']}
              title={one.note === undefined ? name : `${name}\n${one.note}`}
              onPointerDown={(event: PressEvent) =>
                dragIn(event, { stage: () => stage, what: one.things, onAdded })
              }
              onClick={(event: ClickEvent) => {
                stage.commands.addToMiddle(one.things);
                onAdded(event);
              }}
            >
              <span className={s['own-picture']}>
                <img src={pictureOf(one, diagram)} alt="" draggable={false} />
              </span>
              <span className={s['own-name']}>{name}</span>
            </Tool>
          </li>
        );
      })}
    </ul>
  );
}
/** The components of the drawing, to put copies of them on the page. Left out while there are none. */
export function ComponentList({ stage, words, onAdded }: ComponentListProps) {
  const diagram = stage.editor.diagram();
  if (componentsOf(diagram).length === 0) return null;
  return (
    <section className={s['owns']} aria-label={words.components}>
      <Heading level={3} className={s['title']}>
        {words.components}
      </Heading>
      <ComponentItems diagram={diagram} stage={stage} words={words} onAdded={onAdded} />
    </section>
  );
}
