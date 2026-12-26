/** The part of a docs page with the diagram of what the play functions do. The editor is loaded once the reader gets there. */
import type { IndexEntry } from '@soroe/soroe';

import { playsFile, playsKey } from './events';
import { languageNow } from './language';
import { partsLoaded } from './partsLoaded';
import { settingsOf } from './settings';
import { wordsFor } from './words';

import s from './playsPart.module.css';

/** What takes away the diagrams that are on the page. */
const drawn = new Map<string, () => void>();

function heading(words: ReturnType<typeof wordsFor>, count: number): HTMLElement[] {
  const title = document.createElement('h2');
  title.id = 'interaction-flow';
  title.textContent = words.plays;
  const status = document.createElement('p');
  status.role = 'status';
  status.className = s['status'] ?? '';
  status.textContent = words.playing;
  // Many stories take some seconds, one after the other
  const progress = document.createElement('progress');
  progress.max = count;
  progress.value = 0;
  progress.ariaLabel = words.playing;
  return [title, status, progress];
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
  drawn.get(key)?.();
  drawn.delete(key);
  const section = document.createElement('section');
  section.lang = languageNow();
  section.append(...heading(wordsFor(section.lang), stories.length));
  page.append(section);
  const draw = async (): Promise<void> => {
    const { drawPart } = await partsLoaded();
    const built = saved[playsFile(key)?.file ?? ''] ?? 'null';
    const clear = await drawPart(section, { key, stories, settings, built });
    if (clear !== undefined) drawn.set(key, clear);
  };
  const seen = new IntersectionObserver((entries) => {
    if (!entries.some(({ isIntersecting }) => isIntersecting)) return;
    seen.disconnect();
    void draw();
  });
  seen.observe(section);
}
