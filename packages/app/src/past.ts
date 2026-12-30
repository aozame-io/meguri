/** The earlier states of the drawing that is open, read to be looked at. */
import { cutFonts, DiagramError, readDiagram, type CutFonts, type Diagram } from 'meguri/preact';

import { readAs, textFor } from './format';
import type { History, Version } from './history';
import type { Slot } from './slot';

export type Past = {
  /** Those that are not as the drawing is now, the last one first. */
  readonly versions: readonly Version[];
  /** The drawing as such a state of it would be read, so that only what was changed is not the same. */
  readonly now: Diagram;
};

/** The drawing to be given to somebody, with no more of its fonts than it needs. */
export type Given = { readonly text: string } & Pick<CutFonts, 'whole' | 'left'>;

type Open = {
  current: () => { diagram: Diagram; name: string };
  /** Puts another drawing into its place. */
  put: (diagram: Diagram) => Promise<void>;
};
/** What a session does with them. Without a history there are none. */
export const pastOf = (history: History | undefined, slot: Slot | undefined, open: Open) => ({
  text(): string {
    const { diagram, name } = open.current();
    return textFor(name, diagram);
  },
  async given(): Promise<Given> {
    const { diagram, name } = open.current();
    const { diagram: cut, ...fonts } = await cutFonts(diagram);
    return { text: textFor(name, cut), ...fonts };
  },
  async past(): Promise<Past> {
    await slot?.noted();
    const { diagram, name } = open.current();
    const text = textFor(name, diagram);
    const versions = (slot && (await history?.list(slot.id()))) ?? [];
    const [last] = versions;
    const told = last && (await history?.read(last.key));
    return {
      now: await readDiagram(text, readAs(name)),
      versions: told?.text === text ? versions.slice(1) : versions,
    };
  },
  async readVersion(key: string): Promise<Diagram> {
    const told = await history?.read(key);
    if (told === undefined) throw new DiagramError('this state is gone');
    return readDiagram(told.text, readAs(told.name));
  },
  async restore(diagram: Diagram): Promise<void> {
    await slot?.before(open.current());
    await open.put(diagram);
  },
});
