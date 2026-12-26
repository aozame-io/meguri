/** Makes the parts for the editor out of the file of AWS. The pictures go into it as they are. */
import type { SetFrame, SetIcon, SetPart, SetPlan } from '@meguri-dev/core';

import source from '../icons/aws-icons-mermaid.json' with { type: 'json' };
import { frameInFiles, inFiles } from './fileNames';
import { FRAMES, SQUID } from './frames';
import { GROUPS } from './groups';
import NAMES from './names.json' with { type: 'json' };
import { PLANS } from './plans';
import { USES } from './uses';

type Drawn = { readonly body: string; readonly width?: number; readonly height?: number };
type Source = {
  readonly width: number;
  readonly height: number;
  readonly icons: Readonly<Record<string, Drawn>>;
  readonly categories: Readonly<Record<string, readonly string[]>>;
};
const SOURCE: Source = source;
const names: Readonly<Record<string, string>> = NAMES;

/** For dark paper. */
const DARK = '-dark';
/** The sign of a whole kind of services is as large as this, and no service is. */
const KIND = 74;

function pictureOf(key: string): string | undefined {
  const drawn = SOURCE.icons[key];
  if (drawn === undefined) return undefined;
  const { body, width = SOURCE.width, height = SOURCE.height } = drawn;
  const size = `width="${String(width)}" height="${String(height)}"`;
  const box = `viewBox="0 0 ${String(width)} ${String(height)}"`;
  // All of it is ASCII
  return `data:image/svg+xml;base64,${btoa(`<svg xmlns="http://www.w3.org/2000/svg" ${size} ${box}>${body}</svg>`)}`;
}

/** The words of the service that something belongs to: those of the longest name that it begins with. */
function usesOf(key: string): string {
  const [service] = Object.keys(USES)
    .filter((one) => key === one || key.startsWith(`${one}-`))
    .toSorted((a, b) => b.length - a.length);
  return service === undefined ? '' : (USES[service] ?? '');
}

/** The services that most drawings need, the others, what belongs to them, and last the sign of the kind. */
function rankOf(key: string): number {
  if (SOURCE.icons[key]?.width === KIND) return 3;
  if (names[key]?.includes(': ') === true) return 2;
  return Object.hasOwn(USES, key) ? 0 : 1;
}

export function readAws(locale: string): readonly SetPart[] {
  const at = locale.startsWith('ja') ? 1 : locale.startsWith('zh') ? 2 : 0;
  const say = (...words: readonly [string, string, string]): string => words[at];
  /** It is found by its names in every language. */
  const known = (id: string, words: readonly [string, string, string], uses = '') => ({
    id,
    name: words[at],
    uses: `${words.join(' ')} ${uses}`,
  });

  // oxlint-disable-next-line oxc/no-map-spread -- what `known` gives is made for this one alone
  const frames = Object.entries(FRAMES).map(
    ([id, { names: called, icon, color, edge, size, uses }]): SetFrame => ({
      ...known(id, called, uses),
      kind: 'frame',
      group: say('Groups', '囲み', '分组框'),
      width: size[0],
      height: size[1],
      color,
      edge,
      // The other colors are bright enough for dark paper
      stays: color !== SQUID,
      image: icon === undefined ? undefined : pictureOf(icon),
      inFiles: frameInFiles(id),
    }),
  );
  // oxlint-disable-next-line oxc/no-map-spread -- what `known` gives is made for this one alone
  const plans = Object.entries(PLANS).map(([id, { names: called, uses, draw }]): SetPlan => ({
    ...known(id, called, uses),
    ...draw(say),
    kind: 'plan',
    group: say('Common architectures', 'よくある構成', '常见架构'),
  }));
  const iconOf = (
    key: string,
    kind: string,
    group: readonly [string, string, string],
  ): SetIcon[] => {
    const image = pictureOf(key);
    if (image === undefined) return [];
    const isDark = key.endsWith(DARK);
    const plain = isDark ? key.slice(0, -DARK.length) : key;
    const name = names[plain] ?? plain;
    // “Amazon S3: Bucket” is a bucket where it stands in a drawing
    const label = name.replace(/^.*?: /u, '');
    return [
      {
        kind: 'icon',
        id: key,
        name: isDark ? `${name}${say(' (on dark)', '（暗い背景用）', '（深色背景用）')}` : name,
        group: group[at],
        uses: `${usesOf(plain)} ${group.join(' ')}`,
        label,
        // Dark lines, or white ones: each needs the paper that it was drawn for
        ...(isDark ? { back: SQUID } : kind === 'General' ? { back: '#ffffff' } : {}),
        image,
        inFiles: isDark ? undefined : fileNames.get(key),
      },
    ];
  };
  const fileNames = inFiles(SOURCE.icons, names);
  const icons = Object.entries(GROUPS).flatMap(([kind, group]) =>
    (SOURCE.categories[kind] ?? [])
      .toSorted((a, b) => rankOf(a) - rankOf(b))
      .flatMap((key) => iconOf(key, kind, group)),
  );
  return [...frames, ...plans, ...icons];
}
