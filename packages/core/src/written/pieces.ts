/** The statements of a text that is written anew, with the gaps between them. One without a text is gone. */
export type Piece = { readonly gap: string; readonly raw: string | undefined };

/** How far in a statement stands, or nothing for one behind another in the same line. */
export const indentOf = (gap: string): string | undefined =>
  /\n(?<indent>[^\S\n]*)$/u.exec(gap)?.groups?.['indent'];
/** How far in the statements of a list stand. */
export const indentIn = (items: readonly { readonly gap: string }[], standard: string): string =>
  items.map(({ gap }) => indentOf(gap)).find((indent) => indent !== undefined) ?? standard;
export const newlineOf = (text: string): string => (text.includes('\r\n') ? '\r\n' : '\n');

/** What becomes of the gaps around a statement that is taken away: its line goes with it, and comments stay. */
function closedGap(before: string, after: string): string {
  if (!before.includes('\n')) return after.includes('\n') ? after : before;
  if (!after.includes('\n')) return before;
  return `${before.slice(0, before.lastIndexOf('\n')).replace(/\r$/u, '')}${after}`;
}
export function joinedPieces(head: string, pieces: readonly Piece[], rest: string): string {
  let text = head;
  /** The gap that a statement without a text left behind. */
  let open: string | undefined;
  pieces.forEach(({ gap, raw }) => {
    const next = open === undefined ? gap : closedGap(open, gap);
    open = raw === undefined ? next : undefined;
    if (raw !== undefined) text += `${next}${raw}`;
  });
  if (open === undefined) return `${text}${rest}`;
  return `${text}${rest === '' ? open.slice(0, Math.max(0, open.lastIndexOf('\n'))) : closedGap(open, rest)}`;
}
