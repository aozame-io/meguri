/** The text is no drawing: neither of the forms, or a damaged one. */
import { MOST } from '../outside';

export class DiagramError extends Error {
  override name = 'DiagramError';
  /** The file was made by a later version of the editor, and is not read, so that nothing in it is lost. */
  readonly isNewer: boolean;
  /** The file is of an old form of Visio or PowerPoint, or has a password, and is not read. The program that made it can save it in a newer one. */
  readonly isTooOld: boolean;
  /** It is well formed, and more than can be opened: too long a text, too long a list, too large a file. */
  readonly isTooLarge: boolean;
  /** In a text that is made into a drawing, the line that cannot be read, from 1. */
  readonly line: number | undefined;
  constructor(
    message: string,
    options: ErrorOptions & {
      isNewer?: boolean;
      isTooOld?: boolean;
      isTooLarge?: boolean;
      line?: number | undefined;
    } = {},
  ) {
    super(message, options);
    this.isNewer = options.isNewer === true;
    this.isTooOld = options.isTooOld === true;
    this.isTooLarge = options.isTooLarge === true;
    this.line = options.line;
  }
}

/** There is more of it than can be opened. */
export const tooLarge = (message: string): DiagramError =>
  new DiagramError(message, { isTooLarge: true });
/** Before anything is read: what is larger than a browser has room for. */
export function refuseTooLarge(source: string | Blob): void {
  if ((typeof source === 'string' ? source.length : source.size) > MOST.file)
    throw tooLarge('the file is too large');
}
