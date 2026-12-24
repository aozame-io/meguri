/** The exports of a shape in a file. A style has a word of our own for them: `meguriExport=png 1,png 2,svg`. */
import { soundExports, type Exported } from '../exported';
import type { Find } from './find';
import { number, oneOf, partsOf, type Read } from './values';

const EXPORTS = 'meguriExport';
const isKind = (kind: string | undefined): kind is Exported['kind'] =>
  kind === 'png' || kind === 'svg';

export const readExported: Read<Exported> = (value, at) => {
  const { need, get } = partsOf(value, at);
  return { kind: need('kind', oneOf('png', 'svg')), scale: get('scale', number, 1) };
};
export function exportsOf(find: Find): { exports?: readonly Exported[] } {
  const exports = soundExports(
    (find(EXPORTS) ?? '').split(',').flatMap((one) => {
      const [kind, scale = '1'] = one.trim().split(/\s+/u);
      return isKind(kind) && Number(scale) > 0 ? [{ kind, scale: Number(scale) }] : [];
    }),
  );
  return exports === undefined ? {} : { exports };
}
export const exportsIn = (
  exports: readonly Exported[] | undefined,
): Record<string, string | undefined> => ({
  [EXPORTS]: exports
    ?.map(({ kind, scale }) => (kind === 'svg' ? kind : `${kind} ${String(scale)}`))
    .join(','),
});
