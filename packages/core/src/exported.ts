/** The pictures that a shape is exported as: what a design hands over to whoever builds it. */
export type Exported = {
  readonly kind: 'png' | 'svg';
  /** How many pixels of a PNG stand for one of the drawing. An SVG has none. */
  readonly scale: number;
};
/** Every shape can have a few, and more would only slow down what reads them. */
export const MOST_EXPORTS = 12;
const LARGEST = 8;

export const soundExports = (exports: readonly Exported[]): readonly Exported[] | undefined => {
  const known = new Map(
    exports.map(({ kind, scale }): [string, Exported] => {
      const sound = kind === 'svg' ? 1 : Math.min(LARGEST, Math.max(0.1, scale));
      return [`${kind} ${String(sound)}`, { kind, scale: sound }];
    }),
  );
  return known.size === 0 ? undefined : [...known.values()].slice(0, MOST_EXPORTS);
};
