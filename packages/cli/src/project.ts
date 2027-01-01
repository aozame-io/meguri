/** The folder of a project: its files are begun, and what is missing between them is told. */
import { readdir, readFile, stat } from 'node:fs/promises';
import { basename, join, relative, resolve, sep } from 'node:path';

import { drawXlsx, MOST } from '@meguri-dev/core';
import {
  decoded,
  findingsOf,
  isRead,
  matrixOf,
  matrixText,
  newProject,
  PROJECT_FILE,
  projectWords,
  readProject,
  sayFinding,
  scheduleOf,
  TESTS,
  today,
  waitingFor,
  type Project,
  type ProjectFile,
} from '@meguri-dev/project';

import { languageIn } from './documents';
import { put, ToldError } from './files';

const FILES = 2000;
/** Only of those that are read, the text. */
async function filesOf(folder: string): Promise<readonly ProjectFile[]> {
  const found = await readdir(folder, { recursive: true, withFileTypes: true }).catch(() => {
    throw new ToldError(`${folder} is no folder that can be read`);
  });
  const paths = found
    .filter((one) => one.isFile())
    .map(({ parentPath, name }) => relative(folder, join(parentPath, name)).split(sep).join('/'))
    .filter((path) => !/(?:^|\/)(?:\.|node_modules\/)/u.test(path))
    .toSorted();
  if (!paths.some((path) => path.normalize('NFC') === PROJECT_FILE))
    throw new ToldError(
      `${folder} has no ${PROJECT_FILE}. Begin a project with: project new ${folder} <name>`,
    );
  if (paths.length > FILES)
    throw new ToldError(
      `${folder} has more than ${String(FILES)} files. Name the folder of the documents`,
    );
  return Promise.all(
    paths.map(async (path) => {
      // A Mac may give the letters of a name in parts
      const name = path.normalize('NFC');
      if (!isRead(path)) return { path: name, text: '' };
      const file = join(folder, path);
      const { size } = await stat(file);
      if (size > MOST.file) throw new ToldError(`${path} is too large`);
      return { path: name, text: decoded(await readFile(file)) };
    }),
  );
}

/** Writes the files that are not there yet. */
async function beginProject(folder: string, name: string): Promise<string> {
  const title = name === '' ? basename(resolve(folder)) : name;
  const wrote = await Promise.all(
    newProject(title).map(async ({ path, text }) => {
      const file = join(folder, path);
      const isThere = await stat(file).then(
        () => true,
        () => false,
      );
      if (!isThere) await put(file, text);
      return `${isThere ? 'kept ' : 'wrote'} ${file}`;
    }),
  );
  return wrote.join('\n');
}

const percent = (part: number): string => `${String(Math.round(part * 100))}%`;
const words = projectWords.en;
function summaryOf(project: Project): readonly string[] {
  const { name, day, traces, phases, done, planned, tests } = project;
  const covered = (...kinds: readonly ('BD' | 'ST' | 'AT')[]): string => {
    const those = traces.filter(({ found }) => kinds.some((kind) => found[kind] !== undefined));
    return `${String(those.length)} of ${String(traces.length)}`;
  };
  return [
    `${name} on ${day}: ${percent(done)} done, ${percent(planned)} planned by now`,
    ...phases.map((phase) => {
      const points =
        phase.points === 0 ? '' : `, ${String(phase.ticked)}/${String(phase.points)} points`;
      const open =
        phase.openFindings === 0 ? '' : `, ${String(phase.openFindings)} open review findings`;
      return `  ${phase.name}: ${percent(phase.done)} (planned ${percent(phase.planned)})${points}${open}`;
    }),
    `requirements with a design: ${covered('BD')}, with a system or acceptance test: ${covered('ST', 'AT')}`,
    ...TESTS.filter((test) => tests[test].all > 0).map((test) => {
      const { ok, ng, held, open, all } = tests[test];
      return `${words.kinds[test]}: ${String(all)}, OK ${String(ok)}, NG ${String(ng)}, held ${String(held)}, not run ${String(open)}`;
    }),
  ];
}

type Told = { readonly text: string; readonly isSound: boolean };
async function tellProject(folder: string): Promise<Told> {
  const project = readProject(await filesOf(folder), today());
  const findings = findingsOf(project);
  const waiting = waitingFor(project).map((kind) => words.kinds[kind]);
  const lines = [
    ...summaryOf(project),
    ...(waiting.length === 0 ? [] : [`not begun: ${waiting.join(', ')}`]),
    '',
    ...(findings.length === 0 ? ['nothing is missing'] : []),
    ...findings.map((one) => {
      const { id, title, path, line } = one.item;
      return `${path}:${String(line)} ${id} ${title}: ${sayFinding(one, words)}`;
    }),
  ];
  return { text: lines.join('\n'), isSound: findings.length === 0 };
}

async function projectSchedule(folder: string): Promise<string> {
  const chart = scheduleOf(readProject(await filesOf(folder), today()));
  if (chart === undefined)
    throw new ToldError('no task has a day on which it begins and one on which it ends');
  return chart;
}

/** The table from the requirements to the tests: a workbook, or Markdown. */
async function projectMatrix(
  folder: string,
  out: string | undefined,
  lang: string | undefined,
): Promise<string> {
  if (out !== undefined && !/\.(?:xlsx|md)$/iu.test(out))
    throw new ToldError(`${out}: the table is saved as .xlsx or .md`);
  // The documents are in Japanese
  const own = projectWords[languageIn(lang) ?? 'ja'];
  const matrix = matrixOf(readProject(await filesOf(folder), today()), own);
  if (matrix.rows.length === 0) throw new ToldError('there are no requirements yet');
  if (out === undefined) return matrixText(matrix);
  const file = await drawXlsx({ name: own.matrix, ...matrix, kept: 2 });
  await put(
    out,
    /\.md$/iu.test(out) ? matrixText(matrix) : new Uint8Array(await file.arrayBuffer()),
  );
  return out;
}

/** `new <folder> <name>`, `rtm <folder>`, `schedule <folder>`, or only the folder. */
export async function onProject(
  names: readonly string[],
  out: string | undefined,
  lang?: string,
): Promise<Told> {
  const [first, folder, ...title] = names;
  if (first === undefined) throw new ToldError('name the folder of the project');
  if (folder === undefined) return tellProject(first);
  if (first === 'new') return { text: await beginProject(folder, title.join(' ')), isSound: true };
  if (first === 'rtm') return { text: await projectMatrix(folder, out, lang), isSound: true };
  if (first !== 'schedule')
    throw new ToldError(`project ${first}: it is new, rtm, schedule or a folder`);
  const chart = await projectSchedule(folder);
  if (out === undefined) return { text: chart, isSound: true };
  await put(out, chart);
  return { text: out, isSound: true };
}
