/** What a player is told, and what it can be asked. */
import type { Address, ThingId } from '../brands';
import type { Screens } from '../editor/screens';
import type { Page } from '../model';
import type { Move } from './moves';
import type { Played } from './turning';

export type PlayerOptions = {
  readonly page: Page;
  /** The drawing that the page is of. Without it, only components on the page itself have other variants, and there are no styles. */
  readonly diagram?: Played | undefined;
  /** What a shape shows whose data has a `screen`. The others are shown as they are drawn. */
  readonly screens?: Screens | undefined;
  /** The id of the shape to begin with, or of one on it. Left out, the first screen that no line leads to. */
  readonly start?: ThingId | undefined;
  /** The id of a scenario (`scenariosOf`): only its screens and moves are there. Left out, all of them. */
  readonly scenario?: string | undefined;
  /** Whether a screen that is smaller than the host is made as large as that. Asked again when the size of the host changes. */
  readonly fills?: (() => boolean) | undefined;
  /** Another screen is shown, or something on it was pressed. */
  readonly onChange?: () => void;
  /** Opens the link of a shape that is pressed. Left out, it opens in a new tab. */
  readonly visit?: ((address: Address) => void) | undefined;
};
export type Player = {
  /** What is shown now; `undefined` when the page has no screens. */
  readonly now: () => { readonly id: string; readonly name: string } | undefined;
  /** Where it can go from there. Those with a `place` are buttons on the screen too. */
  readonly moves: () => readonly Move[];
  readonly go: (move: Move) => void;
  readonly canGoBack: () => boolean;
  readonly back: () => void;
  /** Whether anything is different from how it began. */
  readonly canRestart: () => boolean;
  /** To where it began. */
  readonly restart: () => void;
  readonly destroy: () => void;
};
