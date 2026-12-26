/** The catalog that the page is in, for the editor: its parts to be put on the map, and their props. */
import {
  openCatalog,
  type Catalog,
  type CatalogFrame,
  type Props,
  type Screens,
} from '@meguri-dev/core';
import { indexEntries, loadStory, storyFrame } from '@soroe/soroe/preview-api';

import { isEntry } from './json';
import { languageNow } from './language';
import { argsIn, withArgs } from './storyArgs';
import { storyNamed } from './storyName';
import { wordsFor } from './words';

import s from './flowEditor.module.css';

const storyWith = (id: string) =>
  indexEntries().find((one) => one.type === 'story' && one.id === id);

/** What Soroe says to a story in a frame. It has no name in its API for addons yet, so an older or newer one may not listen. */
const tell = (frame: HTMLIFrameElement, message: object): void => {
  frame.contentWindow?.postMessage({ soroe: true, ...message }, location.origin);
};

/** The name comes from the file: only a story of this catalog is shown. */
function show(name: string, props: Props): CatalogFrame | undefined {
  const { id, until } = storyNamed(name);
  const story = storyWith(id);
  if (story === undefined) return undefined;
  const element = storyFrame(id, { until });
  element.title = `${story.title}: ${story.name}`;
  // The name of the shape under it would show through
  element.style.background = '#fff';
  let wanted = props;
  // What the story in the frame has beside its own; `undefined` until it is drawn
  let has: Props | undefined;
  let wasThere = false;
  const pass = (): void => {
    if (has === undefined) return;
    const gone = Object.keys(has).filter((key) => !Object.hasOwn(wanted, key));
    const isNew = Object.entries(wanted).some(([key, value]) => has?.[key] !== value);
    has = wanted;
    if (gone.length > 0) tell(element, { type: 'resetArgs', keys: gone });
    if (isNew) tell(element, { type: 'updateArgs', args: wanted });
  };
  const hear = ({ source, origin, data }: MessageEvent<unknown>): void => {
    // The drawing has let go of it
    if (wasThere && !element.isConnected) removeEventListener('message', hear);
    wasThere ||= element.isConnected;
    if (origin !== location.origin || source === null || !isEntry(data)) return;
    if (source !== element.contentWindow || data['soroe'] !== true) return;
    // It was loaded, maybe once more: it has only its own
    if (data['type'] === 'previewReady') has = undefined;
    if (data['type'] !== 'storyRendered' || has !== undefined) return;
    has = {};
    pass();
  };
  addEventListener('message', hear);
  return {
    element,
    set(next) {
      wanted = next;
      pass();
    },
  };
}

/** `undefined` when the catalog cannot be read, as one of an older Soroe. Then the stories are only chosen in the panel. */
export async function homeCatalog(name: string): Promise<Catalog | undefined> {
  try {
    const own = await openCatalog(new URL('.', document.baseURI).href);
    const details: Catalog['details'] = async (part) => {
      const stories = own.parts.find(({ id }) => id === part)?.stories ?? [];
      const [known, ...loaded] = await Promise.all([
        own.details(part),
        ...stories.map(({ id }) => loadStory(id)),
      ]);
      const read = loaded.flatMap((one) =>
        one === undefined ? [] : [argsIn(one.id, one.args, one.argTypes)],
      );
      return withArgs(known, read);
    };
    return { ...own, address: '', name, details, show, takesAll: true };
  } catch {
    return undefined;
  }
}
/** The same frames for when that catalog is not there yet, or cannot be read. Says so where there is no such story. */
export const screens: Screens = (name, { props, follow }) => {
  const frame = show(name, props);
  if (frame === undefined) {
    const text = document.createElement('p');
    text.className = s['missing'] ?? '';
    text.textContent = wordsFor(languageNow()).unknownStory(storyNamed(name).id);
    return text;
  }
  follow(frame.set);
  return frame.element;
};
