/** What the sides of a shape go by when that is not only a length: its content, or the stack that it lies in. */
/** How a shape puts what lies in it one after the other, in the order that the things have on the page. */
export type Stack = {
  readonly way: 'row' | 'column';
  /** From one to the next. */
  readonly gap: number;
  /** Whether what has no room in a row goes into another line below. */
  readonly wraps?: boolean | undefined;
  /** How many stand in each of those lines, in columns that are equally wide. Left out, as many as there is room for. */
  readonly columns?: number | undefined;
  /** From one of those lines to the next. Left out, it is as large as `gap`. */
  readonly lineGap?: number | undefined;
  /** From the edge of the shape to what lies in it. */
  readonly padding: Sides;
  /** Where they stand across the way; `baseline` lets the first lines of their texts stand on one, in a row. */
  readonly align: 'start' | 'center' | 'end' | 'baseline';
  /** Where they stand along it, or in their columns, when there is room to spare; `between` puts that room between them. */
  readonly along: 'start' | 'center' | 'end' | 'between';
};
export type Sides = {
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly left: number;
};
/**
 * What a side of a shape goes by: as long as `content` asks for, or so that it will `fill` the stack that the shape lies
 * in. A side that is left out has the length it was given.
 */
export type Sizing = {
  readonly width?: 'content' | 'fill' | undefined;
  readonly height?: 'content' | 'fill' | undefined;
  /** What such a side is never shorter or longer than. */
  readonly leastWidth?: number | undefined;
  readonly mostWidth?: number | undefined;
  readonly leastHeight?: number | undefined;
  readonly mostHeight?: number | undefined;
};
/** What a side of a container does with a shape in it, when it moves: both sides pull the shape long, `scale` in parts. */
export type Anchor = 'end' | 'both' | 'center' | 'scale';
/** For what lies in a container that is no stack. One that is left out is held to the left, or to the top. */
export type Anchors = { readonly x?: Anchor | undefined; readonly y?: Anchor | undefined };
