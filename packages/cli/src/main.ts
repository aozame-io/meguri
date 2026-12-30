/** The tool: `meguri <command> <file>`. All of it works without a screen, a server and a network. */
import { basename } from 'node:path';
import { parseArgs } from 'node:util';

import { linkTo } from '@meguri-dev/app/link';
import {
  decisions,
  DiagramError,
  DOCUMENT_KINDS,
  drawPng,
  drawSvg,
  findingsIn,
  formNames,
  openComments,
  cutFonts,
  writeDiagram,
  STANDINGS,
  type Checked,
  type Diagram,
  type Standing,
  ThingId,
  sure,
} from '@meguri-dev/core';

import { pageWith } from '../../page/fill';
import { answered, commentedOn } from './comments';
import { makeDocument } from './documents';
import {
  changesSince,
  checked,
  earlier,
  followed,
  given,
  opened,
  put,
  save,
  ToldError,
} from './files';
import guide from './guide.md' with { type: 'text' };
import { tellIcons } from './icons';
import { emptyPage } from './packed';
import { painterWith } from './painter';
import { tellChanges, tellFindings } from './telling';

const APP = 'https://aozame-io.github.io/meguri/app/';

const say = (text: string): void => {
  process.stdout.write(`${text}\n`);
};
const OPTIONS = {
  out: { type: 'string', short: 'o' },
  page: { type: 'string' },
  only: { type: 'string' },
  since: { type: 'string' },
  by: { type: 'string' },
  as: { type: 'string' },
  kind: { type: 'string' },
  lang: { type: 'string' },
  dark: { type: 'boolean' },
  done: { type: 'boolean' },
  help: { type: 'boolean', short: 'h' },
} as const;
const readArgs = () => parseArgs({ allowPositionals: true, options: OPTIONS });
type Given = ReturnType<typeof readArgs>['values'];

/** By its number from 1, its name or its id. */
function pageIn({ pages }: Diagram, wanted: string | undefined): number {
  if (wanted === undefined) return 0;
  const named = pages.findIndex(({ id, name }) => id === wanted || name === wanted);
  const at = named === -1 ? Number(wanted) - 1 : named;
  if (pages[at] === undefined)
    throw new ToldError(
      `no page “${wanted}”. There are ${pages.map(({ name }) => name).join(', ')}`,
    );
  return at;
}

async function draw(name: string, { out, page, only, dark }: Given): Promise<void> {
  const found = await checked(name);
  const { diagram } = found;
  if (diagram === undefined) throw new ToldError(tellFindings(name, found));
  const file = out ?? `${name.replace(/(?:\.flow)?\.[a-z]+$/iu, '')}.png`;
  const options = {
    page: pageIn(diagram, page),
    ...(only === undefined ? {} : { only: only.split(',').map((id) => sure(ThingId, id)) }),
    theme: dark === true ? ('dark' as const) : ('light' as const),
  };
  if (file.toLowerCase().endsWith('.svg')) await put(file, drawSvg(diagram, options));
  else {
    const painter = painterWith((letters) => {
      say(
        `This computer has no font for ${letters.slice(0, 10).join(' ')}: the picture shows boxes for them, and the drawing itself is fine. To see them, install a font such as fonts-noto-cjk`,
      );
    });
    const picture = await drawPng(diagram, { ...options, painter });
    await put(file, new Uint8Array(await picture.arrayBuffer()));
  }
  if (found.findings.length > 0) say(tellFindings(name, found));
  say(`${file} (page ${String(options.page + 1)} of ${String(diagram.pages.length)})`);
}

/** What `--as` says that a remark is. */
function standingOf(as: string | undefined): Standing | undefined {
  const found = STANDINGS.find((one) => one === as);
  if (as !== undefined && found === undefined)
    throw new ToldError(`--as is one of ${STANDINGS.join(', ')}`);
  return found;
}

/** Says what is wrong, and whether that is only how it looks. */
function told(name: string, found: Checked): boolean {
  say(tellFindings(name, found));
  const isSound = found.findings.every(({ level }) => level === 'look');
  if (!isSound) process.exitCode = 1;
  return isSound;
}
async function tidy(name: string, out = name): Promise<void> {
  const found = await checked(name);
  const isSound = found.findings.every(({ level }) => level === 'look');
  // A drawing that follows a text is looked over as it is now, and not as the text alone would be drawn
  const next = isSound ? await followed(name, out) : undefined;
  const last = next === undefined ? found : { diagram: next, findings: findingsIn(next) };
  if (told(next === undefined ? name : out, last) && last.diagram !== undefined) {
    await save(out, last.diagram);
    if (out !== name) say(`wrote ${out}`);
  } else say(`${out} was not written`);
}

type Command = {
  readonly takes: string;
  readonly run: (names: string[], options: Given) => Promise<void> | void;
};
const one = ([name]: readonly string[]): string => {
  if (name === undefined) throw new ToldError('name a file');
  return name;
};
const inTurn = (
  names: readonly string[],
  work: (name: string) => Promise<unknown>,
): Promise<unknown> =>
  names.reduce<Promise<unknown>>(async (before, name) => {
    await before;
    return work(name);
  }, Promise.resolve());

const COMMANDS: Readonly<Record<string, Command>> = {
  guide: {
    takes: 'how a drawing is written, and how to work on one',
    run: () => {
      say(guide);
    },
  },
  tidy: {
    takes:
      '<file> [-o new.megu]: gives places to what has none, puts logos in, checks, and writes the file',
    run: (names, { out }) => tidy(one(names), out),
  },
  check: {
    takes: '<file…>: what is wrong, and what is hard to read',
    run: async (names) => {
      one(names);
      await inTurn(names, async (name) => told(name, await checked(name)));
    },
  },
  draw: {
    takes:
      '<file> [-o picture.png|.svg] [--page name] [--only id,id] [--dark]: a picture to look at',
    run: (names, options) => draw(one(names), options),
  },
  changes: {
    takes: '<file> [--since HEAD]: what is not as it was at a commit, or in another file',
    run: async (names, { since = 'HEAD' }) => {
      const { now, changes } = await changesSince(one(names), since);
      say(tellChanges(now, changes));
    },
  },
  comments: {
    takes: '<file>: what people wrote on the drawing and is not settled',
    run: async (names) => {
      const file = one(names);
      say(openComments(await opened(file), { file }) || 'there are no open comments');
    },
  },
  decisions: {
    takes: '<file>: what was decided about the drawing and why, with what was said against it',
    run: async (names) => {
      const file = one(names);
      say(decisions(await opened(file), { file }) || 'nothing is decided');
    },
  },
  comment: {
    takes:
      '<file> <shape> <text> [--as decision|objection] [--by name] [--page name]: writes a comment on a shape',
    run: async (names, { by = 'AI', as, page }) => {
      const [name = '', id = '', ...words] = names;
      const said = { text: words.join(' '), by, as: standingOf(as) };
      const diagram = await opened(name);
      const { diagram: next, id: made } = commentedOn(
        diagram,
        pageIn(diagram, page),
        sure(ThingId, id),
        said,
      );
      await save(name, next);
      say(`comment ${made}`);
    },
  },
  answer: {
    takes:
      '<file> <comment> [text] [--as decision|objection] [--done] [--by name]: answers a comment, or settles it',
    run: async (names, { done, by = 'AI', as }) => {
      const [name = '', id = '', ...words] = names;
      const answer = { text: words.join(' '), by, as: standingOf(as), isDone: done === true };
      await save(name, answered(await opened(name), id, answer));
    },
  },
  document: {
    takes: `<file> [-o design.md|.mdx] [--kind ${DOCUMENT_KINDS.join('|')}] [--lang en|ja|zh]: writes a document of the drawing, or renews one and leaves what people wrote; without -o, says what can be put into one`,
    run: async (names, { out, kind, lang }) => {
      const name = one(names);
      say(await makeDocument(await opened(name), { name, out, kind, lang }));
    },
  },
  page: {
    takes:
      '<file> -o <page.html> [--since HEAD]: one HTML file that shows the drawing to a person, with what has changed',
    run: async (names, { out, since }) => {
      if (out === undefined) throw new ToldError('name the page with -o');
      const name = one(names);
      const before = since === undefined ? undefined : await earlier(name, since);
      const written = { text: writeDiagram(await opened(name)), name: basename(name) };
      const page = pageWith(await emptyPage(), {
        ...written,
        earlier: before && writeDiagram(before),
      });
      await put(out, page);
      say(out);
    },
  },
  link: {
    takes: '<file>: a link that opens a copy of the drawing in the app, for a person',
    run: async (names) => {
      const { diagram } = await cutFonts(await opened(one(names)));
      say(
        await linkTo(APP, {
          name: basename(one(names)),
          text: writeDiagram(diagram),
        }),
      );
    },
  },
  take: {
    takes: '<link|-> -o <file>: writes the drawing that a person gave back, as a link or a text',
    run: async (names, { out }) => {
      if (out === undefined) throw new ToldError('name the file with -o');
      await save(out, await given(one(names)));
      told(out, await checked(out));
    },
  },
  shapes: {
    takes: 'the names that a shape can have',
    run: () => {
      say(formNames().join(' '));
    },
  },
  icons: {
    takes: '<words>[, <words>…]: the logos with these words in their names',
    run: async (names) => {
      say(await tellIcons(names.join(' ')));
    },
  },
};
const help = (): string =>
  [
    'meguri <command>. An AI begins with: meguri guide',
    '',
    ...Object.entries(COMMANDS).map(([name, { takes }]) => `  ${name.padEnd(9)} ${takes}`),
  ].join('\n');

try {
  const { values, positionals } = readArgs();
  const [name = '', ...rest] = positionals;
  const command = Object.hasOwn(COMMANDS, name) ? COMMANDS[name] : undefined;
  if (command === undefined || values.help === true) {
    say(help());
    if (name !== '' && command === undefined) process.exitCode = 1;
  } else await command.run(rest, values);
} catch (error) {
  // What the caller can put right is one line; anything else is a mistake of ours
  const isTheirs =
    error instanceof ToldError ||
    error instanceof DiagramError ||
    (error instanceof Error && 'code' in error && String(error.code).startsWith('ERR_PARSE_ARGS'));
  if (!isTheirs) throw error;
  process.stderr.write(`${error.message}\n`);
  process.exitCode = 1;
}
