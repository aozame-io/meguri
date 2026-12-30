/** The fonts of the computer that the letters of a drawing need, as there is no browser that finds them. */
import { readdir, readFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';

const FOLDERS = [
  '/usr/share/fonts',
  '/usr/local/share/fonts',
  join(homedir(), '.fonts'),
  join(homedir(), '.local/share/fonts'),
  '/System/Library/Fonts',
  '/Library/Fonts',
  String.raw`C:\Windows\Fonts`,
];
/** The first of them that the computer has is taken for the most letters. */
const PLAIN = [
  /LiberationSans-Regular/iu,
  /(?:^|[/\\])arial\.ttf/iu,
  /Helvetica/iu,
  /NotoSans-Regular/iu,
  /DejaVuSans\.ttf/iu,
];
const BOLD = [
  /LiberationSans-Bold\./iu,
  /arialbd\.ttf/iu,
  /NotoSans-Bold\./iu,
  /DejaVuSans-Bold\./iu,
];
/** Then those with many letters, in a look that goes with it. */
const MANY = [
  /CJK.*Regular/iu,
  /Hiragino.*W3/iu,
  /YuGoth/iu,
  /ipag\.ttf/iu,
  /gothic/iu,
  /Regular/iu,
];

async function filesIn(folder: string): Promise<string[]> {
  try {
    const names = await readdir(folder, { recursive: true });
    return names
      .filter((name) => /\.(?:ttf|otf|ttc)$/iu.test(name))
      .map((name) => join(folder, name));
  } catch {
    return [];
  }
}
const rank = (file: string, order: readonly RegExp[]): number => {
  const at = order.findIndex((one) => one.test(file));
  return at === -1 ? order.length : at;
};

const count = (length: number): number[] => Array.from({ length }, (_, i) => i);

type Reaches = readonly (readonly [from: number, to: number])[];
/** Which letters a font has, as its table `cmap` tells it. Nothing for one that cannot be read. */
function lettersOf(bytes: Uint8Array): Reaches {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  try {
    // Of several fonts in one file, the first
    const start = view.getUint32(0) === 0x74_74_63_66 ? view.getUint32(12) : 0;
    const table = count(view.getUint16(start + 4))
      .map((i) => start + 12 + i * 16)
      .find((at) => view.getUint32(at) === 0x63_6d_61_70);
    if (table === undefined) return [];
    const cmap = view.getUint32(table + 8);
    return count(view.getUint16(cmap + 2)).flatMap((i): [number, number][] => {
      const at = cmap + view.getUint32(cmap + 8 + i * 8);
      const format = view.getUint16(at);
      if (format === 12)
        return count(view.getUint32(at + 12)).map((group) => {
          const from = at + 16 + group * 12;
          return [view.getUint32(from), view.getUint32(from + 4)];
        });
      if (format !== 4) return [];
      const twice = view.getUint16(at + 6);
      return count(twice / 2).map((one) => [
        view.getUint16(at + 16 + twice + one * 2),
        view.getUint16(at + 14 + one * 2),
      ]);
    });
  } catch {
    return [];
  }
}

export type Fonts = {
  readonly files: readonly Uint8Array[];
  /** Letters that no font of the computer has. The picture shows empty boxes for them. */
  readonly missing: readonly string[];
};
const has = (file: string, order: readonly RegExp[]): boolean => rank(file, order) < order.length;
const by = (order: readonly RegExp[]) => (a: string, b: string) => rank(a, order) - rank(b, order);

async function inOrder(): Promise<{ firsts: readonly string[]; others: readonly string[] }> {
  const found = await Promise.all(FOLDERS.map(filesIn));
  const all = found.flat();
  const upright = all.filter((file) => !/Italic|Oblique|Emoji|unifont/iu.test(file));
  const firsts = [PLAIN, BOLD].flatMap(
    (order) => upright.filter((file) => has(file, order)).toSorted(by(order))[0] ?? [],
  );
  const rest = upright.filter((file) => !/Bold|Black|Light|Thin|Mono/iu.test(file));
  // Signs that no usual font has may be in one of the last
  const last = all.filter((file) => /unifont/iu.test(file));
  const others = [...rest.toSorted(by(MANY)), ...last].filter((file) => !firsts.includes(file));
  return { firsts, others };
}

const bytesOf = async (file: string) => new Uint8Array(await readFile(file));
export async function fontsFor(text: string): Promise<Fonts> {
  const { firsts, others } = await inOrder();
  const files: Uint8Array[] = [];
  let left = [...new Set(text)].filter((letter) => !/[\s\p{C}\p{M}]/u.test(letter));
  const without = (bytes: Uint8Array): string[] => {
    const reaches = lettersOf(bytes);
    return left.filter((letter) => {
      const code = letter.codePointAt(0) ?? 0;
      return !reaches.some(([from, to]) => code >= from && code <= to);
    });
  };
  const usual = await Promise.all(firsts.map(bytesOf));
  usual.forEach((bytes) => {
    left = without(bytes);
    files.push(bytes);
  });
  // oxlint-disable-next-line no-restricted-syntax -- fonts are large: they are read one by one, and no more than are needed
  for (const file of others) {
    if (left.length === 0) break;
    // oxlint-disable-next-line no-await-in-loop -- as above
    const bytes = await bytesOf(file);
    const still = without(bytes);
    if (still.length === left.length) continue;
    left = still;
    files.push(bytes);
  }
  return { files, missing: left };
}
