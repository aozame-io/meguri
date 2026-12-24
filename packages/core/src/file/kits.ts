/** Kits in a file. Their things and styles have the ids there that they have in the drawing they come from. */
import { kitOf, partsOfKit, type Kit } from '../kit';
import type { Thing } from '../model';
import { NO_STYLES } from '../style';
import { extraIn, withExtraIn } from './extras';
import { readStyles, stylesAs } from './styles';
import { list, partsOf, string, type Read } from './values';
import type { XmlElement } from './xml';

const KITS = 'meguriKits';

/** Of two with one id, the first one counts. */
export const readKits =
  (thing: Read<Thing>): Read<readonly Kit[] | undefined> =>
  (value, at) => {
    const ids = new Set<string>();
    const kits = list((one, place): Kit => {
      const { need, get } = partsOf(one, place);
      return kitOf({
        id: need('id', string),
        name: need('name', string),
        styles: get('styles', readStyles, NO_STYLES),
        things: get('things', list(thing), []),
      });
    })(value, at).filter(({ id }) => {
      const isNew = !ids.has(id);
      ids.add(id);
      return isNew;
    });
    return kits.length === 0 ? undefined : kits;
  };

type ThingAs = (thing: Thing) => unknown;
/** A kit as the parts that are written of it. */
export function kitAs(kit: Kit, thingAs: ThingAs) {
  const { id, name, styles, things } = partsOfKit(kit);
  return { id, name, styles: stylesAs(styles), things: things.map(thingAs) };
}

const allAs = (kits: readonly Kit[] | undefined, thingAs: ThingAs): unknown =>
  kits === undefined || kits.length === 0 ? undefined : kits.map((kit) => kitAs(kit, thingAs));
/** The kits that the outermost cell of a page carries. */
export const kitsIn = (
  around: XmlElement | undefined,
  read: Read<Thing>,
): readonly Kit[] | undefined => extraIn(around, KITS, readKits(read));
export const withKitsIn = (
  element: XmlElement,
  kits: readonly Kit[] | undefined,
  [read, thingAs]: readonly [Read<Thing>, ThingAs],
): XmlElement =>
  withExtraIn(element, KITS, [
    allAs(element.name === 'mxCell' ? undefined : kitsIn(element, read), thingAs),
    allAs(kits, thingAs),
  ]);
