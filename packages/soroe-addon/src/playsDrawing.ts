/** Draws what the play functions do, made anew each time, and edited like any flow. */
import type { IndexEntry } from '@soroe/soroe';
import { readDiagram, writeDiagram, type Diagram } from 'meguri/preact';

import { asked, clearFlow, drawFlow } from './editor';
import { playsFile } from './events';
import { isEntry } from './json';
import { languageNow } from './language';
import { merged, type About } from './merge';
import { playedOf, type Played } from './plays';
import type { Settings } from './settings';
import { walk } from './walk';
import { wordsFor } from './words';

/** What was not saved, for when the page is drawn again: it is, also when a story file changes. */
type Unsaved = {
  readonly diagram: Diagram;
  /** What the file had as the work on it began. */
  readonly content: string;
};
const unsaved = new Map<string, Unsaved>();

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

export type Part = {
  readonly key: string;
  readonly stories: readonly IndexEntry[];
  readonly settings: Settings;
  /** What the file had as the catalog was built. */
  readonly built: string;
};
/** Gives what takes it away again. */
export async function drawPart(
  section: HTMLElement,
  { key, stories, settings, built }: Part,
): Promise<(() => void) | undefined> {
  const words = wordsFor(languageNow());
  const progress = section.querySelector('progress');
  const [{ plays, failures, size }, answer] = await Promise.all([
    walk(section, stories, settings, () => {
      if (progress !== null) progress.value += 1;
    }),
    asked(key),
  ]);
  if (!section.isConnected) return undefined;
  const played = playedOf(plays, words);
  const failed = failures.map(({ name, error }) => words.playFailed(name, error));
  if (played === undefined) {
    const [status] = section.querySelectorAll('[role="status"]');
    if (failed.length === 0 || status === undefined) section.remove();
    else status.textContent = failed.join(' ');
    progress?.remove();
    return undefined;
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
    drawFlow(
      element,
      {
        content: held,
        key,
        read,
        title: words.plays,
        failed,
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
    return () => {
      clearFlow(element);
    };
  } catch (error) {
    // Somebody has changed the file by hand. Nothing is written over it
    const [status] = section.querySelectorAll('[role="status"]');
    if (status === undefined) throw error;
    progress?.remove();
    status.textContent = `${words.unreadable} ${playsFile(key)?.file ?? ''} (${String(error)})`;
    return undefined;
  }
}
