/** The logos that come with the editor, by their names: `"icon": "aws:lambda"` in the file. */
import { aws } from '@meguri-dev/aws-icons';
import {
  isRaw,
  jsonIn,
  newDiagram,
  NO_THING,
  partThings,
  writeDiagram,
  type Raw,
  type SetPart,
} from '@meguri-dev/core';

const START = 'aws:';

let read: Promise<readonly SetPart[]> | undefined;
const parts = async (): Promise<readonly SetPart[]> => {
  read ??= aws.read('en');
  const all = await read;
  return all.filter(({ kind }) => kind !== 'plan');
};
/** Without what tells it from the others only in the list: `Lambda` and `lambda` are the same. */
const bare = (name: string): string =>
  name.toLowerCase().replaceAll(/^(?:amazon|aws)|[^a-z\d]/gu, '');

type Icon = { readonly name: string; readonly says: string; readonly holds: boolean };
/** Those with all of the words, the ones that are named so first. */
async function iconsFor(words: string): Promise<readonly Icon[]> {
  const wanted = words.toLowerCase().split(/\s+/u).filter(Boolean);
  const all = await parts();
  return all
    .filter(({ id, name, uses = '' }) => {
      const text = `${id} ${name} ${uses}`.toLowerCase();
      return wanted.every((word) => text.includes(word));
    })
    .toSorted((a, b) => Number(bare(b.name) === bare(words)) - Number(bare(a.name) === bare(words)))
    .map(({ id, name, kind }) => ({ name: START + id, says: name, holds: kind === 'frame' }));
}

/** The lines for all that were asked for, which have a `,` between them. */
export async function tellIcons(words: string): Promise<string> {
  const asked = words
    .split(',')
    .map((one) => one.trim())
    .filter(Boolean);
  const all = await Promise.all(asked.map(async (one) => ({ one, found: await iconsFor(one) })));
  const most = asked.length > 1 ? 5 : 30;
  const linesOf = ({ one, found }: (typeof all)[number]): string =>
    found.length === 0
      ? `none for “${one}”`
      : found
          .slice(0, most)
          .map(
            ({ name, says, holds }) =>
              `${name}  ${says}${holds ? ' (a frame that others lie in)' : ''}`,
          )
          .join('\n');
  return all.map(linesOf).join('\n\n');
}

/** How a shape with that logo is written in a file, with its pictures. */
async function writtenAs(wanted: string) {
  const all = await parts();
  const name = bare(wanted.replace(/^aws:/iu, ''));
  const part =
    all.find(({ id }) => bare(id) === name) ?? all.find((one) => bare(one.name) === name);
  if (part === undefined) return undefined;
  const empty = newDiagram();
  const pages = empty.pages.map((page) => ({
    ...page,
    things: partThings(part, all, { layer: NO_THING, route: 'around' }),
  }));
  const file = jsonIn(writeDiagram({ ...empty, pages }, 'json'));
  if (!isRaw(file) || !Array.isArray(file['pages'])) return undefined;
  const page: unknown = file['pages'][0];
  const things: readonly unknown[] =
    isRaw(page) && Array.isArray(page['things']) ? page['things'] : [];
  const shape = things.find((one): one is Raw => isRaw(one) && one['kind'] === 'shape');
  if (shape === undefined) return undefined;
  const { id: _, parent: _parent, box, ...rest } = shape;
  const size = part.kind === 'icon' && Array.isArray(box) ? { box: box.slice(2) } : {};
  return {
    shape: { ...rest, ...size },
    pictures: isRaw(file['pictures']) ? file['pictures'] : {},
  };
}

export type WithIcons = { readonly file: unknown; readonly unknown: readonly string[] };
/** The file with the logos put in. Those that are not known are told. */
export async function withIcons(file: unknown): Promise<WithIcons> {
  if (!isRaw(file) || !Array.isArray(file['pages'])) return { file, unknown: [] };
  const missing: string[] = [];
  let pictures: Raw = isRaw(file['pictures']) ? file['pictures'] : {};
  const thingWith = async (thing: unknown): Promise<unknown> => {
    if (!isRaw(thing) || typeof thing['icon'] !== 'string') return thing;
    const { icon, ...own } = thing;
    const found = await writtenAs(icon);
    if (found === undefined) {
      missing.push(icon);
      return own;
    }
    pictures = { ...pictures, ...found.pictures };
    const usually: Raw = found.shape;
    const both = (name: string): Raw => {
      const [usual, said] = [usually[name], own[name]];
      return isRaw(usual) ? { [name]: { ...usual, ...(isRaw(said) ? said : {}) } } : {};
    };
    return { ...found.shape, ...own, ...both('look'), ...both('textLook') };
  };
  const pages = await Promise.all(
    file['pages'].map(async (page: unknown) =>
      isRaw(page) && Array.isArray(page['things'])
        ? { ...page, things: await Promise.all(page['things'].map(thingWith)) }
        : page,
    ),
  );
  return {
    file: { ...file, pages, ...(Object.keys(pictures).length === 0 ? {} : { pictures }) },
    unknown: [...new Set(missing)],
  };
}
