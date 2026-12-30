/**
 * What reads a design for DynamoDB is loaded beside the editor, and before a file that needs it is opened, as few drawings
 * have one. So what reads a page or a text at once finds it there.
 */
import { DiagramError } from '../file/error';
import type { Page } from '../model';
import type {
  designIn,
  designThings,
  dynamoProblemsIn,
  scribedDesign,
  toldByJsonText,
  withAnswers,
} from './all';
import { hasDynamo, mayBeDynamoFile } from './known';

/** What the editor does with it by itself. All else is asked of `./all` by who shows it. */
type Dynamo = {
  readonly designIn: typeof designIn;
  readonly designThings: typeof designThings;
  readonly dynamoProblemsIn: typeof dynamoProblemsIn;
  readonly scribedDesign: typeof scribedDesign;
  readonly toldByJsonText: typeof toldByJsonText;
  readonly withAnswers: typeof withAnswers;
};
let dynamo: Dynamo | undefined;

/** For who has it from the start. */
export function keepDynamo(all: Dynamo): void {
  dynamo = all;
}
/** Without a network all else goes on, and only a design for DynamoDB cannot be read. */
export async function loadDynamo(): Promise<void> {
  if (dynamo !== undefined) return;
  try {
    keepDynamo(await import('./all'));
  } catch {
    // The next text that needs it says so
  }
}
export const dynamoHere = (): Dynamo | undefined => dynamo;
export function dynamoNow(): Dynamo {
  if (dynamo === undefined) throw new DiagramError('DynamoDB is not loaded yet: try it again');
  return dynamo;
}
/** The page with the lines from what is read to the keys that find it. */
export const answered = (page: Page): Page =>
  dynamo !== undefined && hasDynamo(page) ? dynamo.withAnswers(page) : page;
/** The text of a design when it is JSON of AWS, and any other text as it is. */
export const asDesign = (text: string): string =>
  mayBeDynamoFile(text) ? (dynamoNow().toldByJsonText(text)?.text ?? text) : text;
