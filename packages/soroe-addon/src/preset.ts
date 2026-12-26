/** What soroe reads when `addons` lists `@meguri-dev/soroe-addon`: a page for each `*.flow.json`, and saving it in the dev server. */
import type { Indexer } from '@soroe/soroe';
import type { ServerChannel } from '@soroe/soroe/core-server';

import { EVENTS, type Ask, type Here, type Save, type Saved } from './events';
import { heldBy, pageFor, previewFor, saved } from './files';

export type AddonOptions = {
  /** Where the files are, from the root of the project. */
  flowGlob?: string;
  /** Where the saved diagrams of play functions are, for a catalog that is built. Left out, they are looked for in all folders. */
  playsGlob?: string;
  /** Who writes the comments. Left out, the `user.name` of git. */
  author?: string;
};

/** What soroe adds to the options: the folder of the project. Up to 0.1.0-alpha.9 it does not. */
type Given = AddonOptions & { root?: string };

const indexer: Indexer = {
  test: /\.flow\.json$/u,
  async createIndex(file) {
    return [
      {
        type: 'story',
        exportName: 'Flow',
        ...(await pageFor(file)),
        // Only its page counts: the story itself has nothing to show or to test
        tags: ['autodocs', '!dev', '!test', '!manifest'],
        metaTags: ['!manifest'],
      },
    ];
  },
};

export const stories = <T>(
  entries: T[] = [],
  { flowGlob = 'src/**/*.flow.json' }: AddonOptions = {},
): (T | string)[] => [...entries, flowGlob];

export const experimental_indexers = (existing: Indexer[] = []): Indexer[] => [
  indexer,
  ...existing,
];

export const previewAnnotations = async (
  entries: string[] = [],
  { playsGlob, root }: Given = {},
): Promise<string[]> => [...entries, await previewFor(playsGlob, root)];

async function gitName(): Promise<string | undefined> {
  try {
    const git = Bun.spawn(['git', 'config', 'user.name'], { stderr: 'ignore' });
    const name = await new Response(git.stdout).text();
    return name.trim() || undefined;
  } catch {
    // No git here
    return undefined;
  }
}

export async function experimental_serverChannel(
  channel: ServerChannel,
  options: Given = {},
): Promise<ServerChannel> {
  const author = options.author ?? (await gitName());
  const greet = async ({ key }: Ask): Promise<void> => {
    const held = await heldBy(key, options.root);
    if (held !== undefined) channel.emit(EVENTS.here, { key, author, ...held } satisfies Here);
  };
  channel.on(EVENTS.ask, (ask: Ask) => {
    void greet(ask);
  });
  const answer = async (save: Save): Promise<void> => {
    const { key, text } = save;
    channel.emit(EVENTS.saved, { key, text, ...(await saved(save, options.root)) } satisfies Saved);
  };
  channel.on(EVENTS.save, (save: Save) => {
    void answer(save);
  });
  return channel;
}
