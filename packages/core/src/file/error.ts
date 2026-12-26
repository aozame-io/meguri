/** The text is no drawing: neither of the forms, or a damaged one. */
export class DiagramError extends Error {
  override name = 'DiagramError';
  /** The file was made by a later version of the editor, and is not read, so that nothing in it is lost. */
  readonly isNewer: boolean;
  /** The file is of an old form of Visio or PowerPoint, or has a password, and is not read. The program that made it can save it in a newer one. */
  readonly isTooOld: boolean;
  /** In a text that is made into a drawing, the line that cannot be read, from 1. */
  readonly line: number | undefined;
  constructor(
    message: string,
    options: ErrorOptions & {
      isNewer?: boolean;
      isTooOld?: boolean;
      line?: number | undefined;
    } = {},
  ) {
    super(message, options);
    this.isNewer = options.isNewer === true;
    this.isTooOld = options.isTooOld === true;
    this.line = options.line;
  }
}
