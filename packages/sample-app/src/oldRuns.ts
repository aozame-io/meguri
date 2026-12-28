/** Until version 8 a flow waited for approvals, and what was on its way was kept beside the DB. Only upgradeApprovals.ts reads it. */
import type { Workflow } from 'meguri/preact';

/** What stood in one field of a board when its button was pressed. */
type Said = {
  /** That of the field. */
  readonly id: string;
  readonly title: string;
  readonly value: string;
  /** The value for the eye, as it was then. */
  readonly text: string;
};
/** One time that a button was pressed, on its way through a flow with approvals. */
export type OldRun = {
  readonly id: string;
  /** When it began, as an ISO text. */
  readonly at: string;
  /** Who pressed the button, by name. */
  readonly by?: string | undefined;
  readonly board: string;
  readonly flow: string;
  readonly said: readonly Said[];
  /** The flow of that moment: a later change is only for what begins then. */
  readonly way: Workflow;
  readonly approvals: number;
  /** Who gave them, by name. */
  readonly approvedBy?: readonly string[];
  /** The steps that kept it in the database already. */
  readonly saved: readonly string[];
  /** It was sent back to be changed. */
  readonly isReturned: boolean;
};
