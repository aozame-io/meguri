/** Slides that are made of a text in Markdown, and that follow it when it is changed. */
import { describe, expect, test } from 'bun:test';

import { readDeck } from '../src/deck/deck';
import { asNew, withDeck } from '../src/deck/merging';
import { isShowing } from '../src/draw/showing';
import { guessed } from '../src/draw/text';
import { readDiagram, writeDiagram } from '../src/file/open';
import { plain, type Diagram, type Page, type Shape, type Thing } from '../src/model';

const TALK = `---
theme: forest
---

# Shall we split it?

The team decides on Friday

---

## What is wrong

- It is slow
- It stops at night

<!-- Begin with the night of the 3rd. -->

---

## What we could do

|  | Leave it | Split it |
| --- | --- | --- |
| Work | None | 3 weeks |

---

## How it would look

\`\`\`mermaid
flowchart LR
  web[Page] --> api[API]
\`\`\`
`;
const deckOf = (text: string, into?: Diagram): Promise<Diagram> =>
  readDeck(text, { measure: guessed, into });
const shapesOn = (page: Page | undefined): Shape[] =>
  page?.things.flatMap((thing) => (thing.kind === 'shape' ? [thing] : [])) ?? [];
const said = (page: Page | undefined): string[] => shapesOn(page).map(({ text }) => plain(text));

describe('reading', () => {
  test('each part between dashes is a slide, with its title, theme and notes', async () => {
    const { pages, styles } = await deckOf(TALK);
    expect(pages.map(({ name }) => name)).toEqual([
      'Shall we split it?',
      'What is wrong',
      'What we could do',
      'How it would look',
    ]);
    expect(pages[1]?.notes).toBe('Begin with the night of the 3rd.');
    expect(styles?.colors.some(({ id }) => id.startsWith('theme-'))).toBe(true);
  });
  test('tables and diagrams can be edited, and lie on the slide', async () => {
    const { pages } = await deckOf(TALK);
    expect(said(pages[2]).join(' ')).toContain('Leave it');
    expect(said(pages[3])).toContain('API');
    pages.forEach((page) => {
      const layers = new Set(
        page.things.filter(({ kind }) => kind === 'layer').map(({ id }) => id),
      );
      shapesOn(page)
        .filter(({ parent }) => parent !== undefined && layers.has(parent))
        .forEach(({ box }) => {
          expect(box.x).toBeGreaterThanOrEqual(0);
          expect(box.x + box.width).toBeLessThanOrEqual(1280);
          expect(box.y + box.height).toBeLessThanOrEqual(720);
        });
    });
  });
  test('kinds of diagrams that are loaded later are drawn too', async () => {
    const pie = '```mermaid\npie\n  "Slow" : 3\n  "Fine" : 7\n```';
    const uml = '```plantuml\n@startuml\nAlice -> Bob: asks\n@enduml\n```';
    const { pages } = await deckOf(`## Pie\n\n${pie}\n\n---\n\n## Talk\n\n${uml}\n`);
    expect(pages.map((page) => shapesOn(page).length > 1)).toEqual([true, true]);
    expect(said(pages[1])).toContain('Alice');
  });
  test('headings alone begin slides too', async () => {
    const { pages } = await deckOf('# One\n\nIt begins\n\n## Two\n\n- a\n\n## Three\n\n- b\n');
    expect(pages.map(({ name }) => name)).toEqual(['One', 'Two', 'Three']);
  });
  test.each(['The%20plan', 'the-plan', 'p'])(
    'a page of the drawing is shown by %p',
    async (name) => {
      const into = await readDiagram(
        '{"type":"meguri","version":1,"pages":[{"id":"p","name":"The plan","things":[{"id":"a","text":"Shop","box":[0,0,90,40]}]}]}',
      );
      const { pages } = await deckOf(`## Look\n\n![](#${name})\n`, into);
      const [shown] = pages[0]?.things.filter(isShowing) ?? [];
      expect(String(shown?.shows)).toBe('p');
    },
  );
  test('what is not there is told', async () => {
    await expect(deckOf('## Look\n\n![](#nowhere)\n')).rejects.toThrow('nowhere');
    await expect(deckOf('\n')).rejects.toThrow();
  });
});

describe('again', () => {
  test('the same text changes nothing', async () => {
    const first = await deckOf(TALK);
    expect(writeDiagram(withDeck(first, await deckOf(TALK, first)))).toBe(writeDiagram(first));
  });
  test('what was moved, added and said by hand stays', async () => {
    const first = await deckOf(TALK);
    const lowered = (thing: Thing): Thing =>
      thing.kind === 'shape' && thing.slot === 'body'
        ? { ...thing, box: { ...thing.box, y: 333 } }
        : thing;
    const [cover, wrong, ...others] = first.pages;
    if (cover === undefined || wrong === undefined) throw new Error('the talk has four slides');
    const moved = { ...wrong, things: wrong.things.map(lowered) };
    const before: Diagram = { ...first, pages: [cover, moved, ...others] };
    const text = TALK.replace('It is slow', 'It is very slow').replace(
      '## What is wrong',
      '## New\n\n- first\n\n---\n\n## What is wrong',
    );
    const { pages } = withDeck(before, await deckOf(text, before));
    expect(pages.map(({ name }) => name).slice(0, 3)).toEqual([
      'Shall we split it?',
      'New',
      'What is wrong',
    ]);
    const body = shapesOn(pages[2]).find(({ slot }) => slot === 'body');
    expect(body?.box.y).toBe(333);
    expect(plain(body?.text ?? [])).toContain('very slow');
    expect(new Set(pages.map(({ id }) => id)).size).toBe(pages.length);
  });
  test('another theme in the text dresses the slides that are there', async () => {
    const first = await deckOf(TALK);
    const text = TALK.replace('forest', 'night');
    const next = withDeck(first, await deckOf(text, first));
    expect(writeDiagram(next)).toBe(writeDiagram(await deckOf(text)));
  });
  test('slides that are put in by hand get ids of their own', async () => {
    const deck = await deckOf(TALK);
    const ids = [...asNew(deck), ...asNew(deck)].map(({ id }) => id);
    expect(new Set(ids).size).toBe(8);
  });
});
