/** What is chosen, in words: said to a screen reader as the choice changes. */
import type { Stage, Thing } from '@meguri-dev/core';
import { offeredName, plain, SECTION, targetOf } from '@meguri-dev/core/internal';

import type { DiagramWords } from './words';

/** The kind of thing that it is. */
export function kindNameOf(thing: Thing, words: DiagramWords): string {
  if (thing.kind !== 'shape') return words.connector;
  if (thing.section === true) return words.shapeNames[SECTION] ?? words.otherShape;
  if (thing.way !== undefined) return words.drawnForm;
  return (
    words.shapeNames[thing.shape] ?? words.shapeNames[offeredName(thing.shape)] ?? words.otherShape
  );
}

/** What it is found by in a list: its name, or else its text, or the kind that it is. */
export function calledOf(thing: Thing, words: DiagramWords): string {
  const text = plain(thing.text).replaceAll(/\s+/gu, ' ').trim();
  return thing.name ?? (text === '' ? kindNameOf(thing, words) : text);
}

export function describe({ editor, commands }: Stage, words: DiagramWords): string {
  const chosen = editor.chosen();
  const [only] = chosen;
  if (only === undefined) return words.nothingChosen;
  if (chosen.length > 1) return words.chosenMany(chosen.length);
  const all = editor.page().things.filter((thing) => thing.kind !== 'layer');
  const said = words.chosen({
    name: only.name ?? kindNameOf(only, words),
    text: plain(only.text).replaceAll('\n', ' '),
    at: all.findIndex((thing) => thing.id === only.id) + 1,
    count: all.length,
  });
  const { knot } = commands.shaped() ?? {};
  if (knot !== undefined) return `${words.point(knot + 1)}, ${said}`;
  const component = commands.component();
  const { name = words.unnamedComponent } = component ?? {};
  const about = [
    ...(component?.kind === 'main' ? [words.component] : []),
    ...(component?.kind === 'copy' && component.shape.id === only.id
      ? [words.copyOfComponent(name)]
      : []),
    ...commands.problems().flatMap(({ on, text }) => (on === only.id ? [text] : [])),
    ...(targetOf(only.link) === undefined ? [] : [words.hasLink]),
  ];
  return [said, ...about].join(', ');
}
