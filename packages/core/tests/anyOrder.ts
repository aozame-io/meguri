/** What brings shapes and lines in order, for the commands that are done by chance. */
import { LAYOUTS } from '../src/editor/layouts';
import { ORDERS } from '../src/ordering';
import type { Doing } from './chances';

export const ORDER_DOINGS: Readonly<Record<string, Doing>> = {
  bundle: ({ commands }) => commands.bundle(),
  unbundle: ({ commands }) => commands.unbundle(),
  chooseTied: ({ commands }) => commands.chooseTied(),
  foresee: ({ commands }, { pick }) => commands.foresee(pick([undefined, ...LAYOUTS])),
  orderInside: ({ commands }, { pick }) =>
    commands.orderInside(pick([undefined, ...ORDERS.map((name) => ({ by: name }))])),
};
