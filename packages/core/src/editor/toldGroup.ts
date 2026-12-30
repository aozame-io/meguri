/** What a text tells, in a group that keeps the text, so that both can be changed later. */
import { DiagramError } from '../file/error';
import { newShape } from '../file/fresh';
import type { Page, Shape, Thing } from '../model';
import { keyedThings } from '../written/keys';
import type { Home } from '../written/things';
import { refitted } from './refitting';

/** The group and all that is in it, for `page`. Throws a `DiagramError` when the text cannot be read, or tells nothing. */
export function toldGroup(text: string, page: Page, home: Home): readonly Thing[] {
  const box = { x: 0, y: 0, width: 0, height: 0 };
  const group: Shape = { ...newShape('group', home.layer, box), told: { text } };
  const inner = keyedThings(text, { ...home, layer: group.id });
  if (inner.length === 0) throw new DiagramError('the text has nothing to draw in it');
  return refitted({ ...page, things: [group, ...inner] }, group.id).things;
}
