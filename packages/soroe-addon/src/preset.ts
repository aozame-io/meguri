/** What soroe reads when `addons` lists `@meguri-dev/soroe-addon`: a page for each `*.flow.json`, and saving it in the dev server. */
import type { Indexer } from '@soroe/soroe';
import type { ServerChannel } from '@soroe/soroe/core-server';

import { EVENTS, type Ask, type Here, type Save, type Saved } from './events';
import { isKnown, pageFor, saved } from './files';

export type AddonOptions = {
  /** Where the files are, from the root of the project. */
  flowGlob?: string;
  /** Who writes the comments. Left out, the `user.name` of git. */
  author?: string;
};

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
  options: AddonOptions = {},
): Promise<ServerChannel> {
  const author = options.author ?? (await gitName());
  channel.on(EVENTS.ask, ({ key }: Ask) => {
    if (isKnown(key)) channel.emit(EVENTS.here, { key, author } satisfies Here);
  });
  const answer = async (save: Save): Promise<void> => {
    const problem = await saved(save);
    const { key, text } = save;
    const said: Saved = { key, text, ...(problem === undefined ? {} : { problem }) };
    channel.emit(EVENTS.saved, said);
  };
  channel.on(EVENTS.save, (save: Save) => {
    void answer(save);
  });
  return channel;
}
