/** The part of a docs page with the diagram of what the play functions do: made anew each time, and edited like any flow. */
import type { IndexEntry } from '@soroe/soroe';
import { readDiagram, writeDiagram, type Diagram } from 'meguri/preact';

import { asked, clearFlow, drawFlow } from './editor';
import { playsFile, playsKey } from './events';
import { isEntry } from './json';
import { languageNow } from './language';
import { merged, type About } from './merge';
import { playedOf, type Played } from './plays';
import { settingsOf, walk, type Settings } from './walk';
import { wordsFor } from './words';

import s from './playsPart.module.css';

/** What was not saved, for when the page is drawn again: it is, also when a story file changes. */
type Unsaved = {
  readonly diagram: Diagram;
  /** What the file had as the work on it began. */
  readonly content: string;
};
const unsaved = new Map<string, Unsaved>();
const drawn = new Map<string, HTMLElement>();

/** The drawing of a file, with what the stories do now. */
async function diagramOf(content: string, played: Played, about: About): Promise<Diagram> {
  const file: unknown = JSON.parse(content);
  if (!isEntry(file)) return readDiagram(JSON.stringify(merged(played, about)));
  const { pages } = await readDiagram(content);
  const places = new Map(
    pages[0]?.things.flatMap((thing) => (thing.kind === 'shape' ? [[thing.id, thing.box]] : [])),
  );
  return readDiagram(JSON.stringify(merged(played, about, { file, places })));
}

type Part = {
  readonly key: string;
  readonly stories: readonly IndexEntry[];
  readonly settings: Settings;
  /** What the file had as the catalog was built. */
  readonly built: string;
};
async function draw(section: HTMLElement, { key, stories, settings, built }: Part): Promise<void> {
  const words = wordsFor(languageNow());
  const [{ plays, size }, answer] = await Promise.all([
    walk(section, stories, settings),
    asked(key),
  ]);
  if (!section.isConnected) return;
  const played = playedOf(plays, words);
  if (played === undefined) {
    section.remove();
    return;
  }
  const about: About = { title: words.plays, size, out: words.out };
  const read = (content: string): Promise<Diagram> => diagramOf(content, played, about);
  const left = unsaved.get(key);
  let held = left?.content ?? answer?.content ?? built;
  try {
    const saved = await read(held);
    const now = left === undefined ? saved : await read(writeDiagram(left.diagram));
    const element = document.createElement('div');
    element.className = 'sb-unstyled';
    section.replaceChildren(element);
    drawn.set(key, element);
    drawFlow(
      element,
      {
        content: held,
        key,
        read,
        title: words.plays,
        onSave: () => undefined,
        onHeld(content) {
          held = content;
        },
        onEdit(diagram) {
          if (diagram === undefined) unsaved.delete(key);
          else unsaved.set(key, { diagram, content: held });
        },
      },
      { first: { now, saved }, answer },
    );
  } catch (error) {
    // Somebody has changed the file by hand. Nothing is written over it
    const [status] = section.querySelectorAll('[role="status"]');
    if (status === undefined) throw error;
    status.textContent = `${words.unreadable} ${playsFile(key)?.file ?? ''} (${String(error)})`;
  }
}

function heading(words: ReturnType<typeof wordsFor>): HTMLElement[] {
  const title = document.createElement('h2');
  title.id = 'interaction-flow';
  title.textContent = words.plays;
  const status = document.createElement('p');
  status.role = 'status';
  status.className = s['status'] ?? '';
  status.textContent = words.playing;
  return [title, status];
}

/** Plays and draws once the reader gets there. */
export function addPlays(
  stories: readonly IndexEntry[],
  parameter: unknown,
  saved: Readonly<Record<string, string>>,
): void {
  const settings = settingsOf(parameter);
  const page = document.querySelector('#docs-root article');
  const [first] = stories;
  if (settings.isOff || page === null || first === undefined) return;
  const key = playsKey(first.importPath);
  const before = drawn.get(key);
  if (before !== undefined) clearFlow(before);
  drawn.delete(key);
  const section = document.createElement('section');
  section.lang = languageNow();
  section.append(...heading(wordsFor(section.lang)));
  page.append(section);
  const seen = new IntersectionObserver((entries) => {
    if (!entries.some(({ isIntersecting }) => isIntersecting)) return;
    seen.disconnect();
    void draw(section, {
      key,
      stories,
      settings,
      built: saved[playsFile(key)?.file ?? ''] ?? 'null',
    });
  });
  seen.observe(section);
}
