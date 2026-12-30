/** The id of a thing in a drawing of a test. */
import { ThingId, sure } from '../src/brands';

export const thingId = (id: string): ThingId => sure(ThingId, id);
export const thingIds = (...ids: readonly string[]): ThingId[] => ids.map(thingId);
/** The one layer of most of them. */
export const LAYER = thingId('layer');
