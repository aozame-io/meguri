/** What the page of a flow and the dev server say to each other. A built catalog has no server, so nobody answers there. */
export const EVENTS = {
  /** The page: is somebody there who can save this file? */
  ask: 'meguri/flow/ask',
  /** The server: yes, and this is who writes the comments. */
  here: 'meguri/flow/here',
  save: 'meguri/flow/save',
  saved: 'meguri/flow/saved',
} as const;

/** `key` stands for the file: where it lies on the disk is said to nobody. */
export type Ask = { readonly key: string };
export type Here = {
  readonly key: string;
  readonly author: string | undefined;
  /** For a diagram of play functions: what its file has, `null` while there is none. */
  readonly content?: string;
};
export type Save = {
  readonly key: string;
  /** The content that the page began with, as `JSON.stringify` writes it. */
  readonly base: string;
  readonly text: string;
};
/** `changed`: somebody else has changed the file since. */
export type Problem = 'changed' | 'failed';
export type Saved = {
  readonly key: string;
  readonly text: string;
  readonly problem?: Problem;
  /** What the file has instead, when somebody else has changed it. */
  readonly theirs?: string;
};

const PLAYS = 'plays:';
/** The diagram of the play functions in a story file, which the catalog names from its root. */
export const playsKey = (importPath: string): string => `${PLAYS}${importPath}`;
/** The file that it is saved in, beside the stories: `Form.stories.tsx` has `Form.plays.json`. */
export function playsFile(key: string): { stories: string; file: string } | undefined {
  if (!key.startsWith(PLAYS)) return undefined;
  const stories = key.slice(PLAYS.length);
  const { stem } =
    /^(?<stem>.+?)(?:\.(?:stories|story))?\.(?:[cm]?[jt]sx?|svelte|vue|mdx)$/u.exec(stories)
      ?.groups ?? {};
  return stem === undefined ? undefined : { stories, file: `${stem}.plays.json` };
}
