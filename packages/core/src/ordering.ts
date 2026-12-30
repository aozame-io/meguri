/** How a container finds places by itself for what lies in it, by the lines between those. */
export const ORDERS = [
  'down',
  'right',
  'tree',
  'treeRight',
  'chart',
  'mind',
  'radial',
  'circle',
  'organic',
] as const;
export type OrderName = (typeof ORDERS)[number];
export type Ordering = {
  readonly by: OrderName;
  /** How far apart things stand that are beside each other. */
  readonly gap: number;
  /** Up instead of down, and to the left instead of to the right. */
  readonly isTurned: boolean;
};
