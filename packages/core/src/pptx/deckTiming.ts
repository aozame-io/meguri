/** When the things of a PowerPoint slide come up. */
import type { Entrance } from '../entrance';
import type { XmlElement } from '../file/xml';
import { allIn, deepIn, into } from './deckXml';

/** The numbers that PowerPoint has for its ways to come. Those that move come upwards here, and all others slowly. */
const WAYS: Readonly<Record<string, Entrance['as']>> = {
  1: 'once',
  2: 'rise',
  12: 'rise',
  37: 'rise',
  42: 'rise',
  47: 'rise',
};
/** What comes with which press, by the numbers of the things. What comes by itself at the beginning is there. */
export function entrancesIn(slide: XmlElement): Map<string, Entrance> {
  const main = deepIn(into(slide, 'timing'), 'cTn').find(
    ({ attrs }) => attrs['nodeType'] === 'mainSeq',
  );
  const found = new Map<string, Entrance>();
  let turn = 0;
  allIn(into(main, 'childTnLst'), 'par').forEach((press) => {
    const effects = deepIn(press, 'cTn').filter(({ attrs }) => attrs['presetClass'] !== undefined);
    const isPressed = effects.some(({ attrs }) => attrs['nodeType'] === 'clickEffect');
    const coming = effects.flatMap((effect): [string, Entrance['as']][] => {
      const id = deepIn(effect, 'spTgt')[0]?.attrs['spid'];
      const isNew = effect.attrs['presetClass'] === 'entr' && id !== undefined && !found.has(id);
      return isNew ? [[id, WAYS[effect.attrs['presetID'] ?? ''] ?? 'fade']] : [];
    });
    // One that only goes away or shakes takes no press here
    if (!isPressed || coming.length === 0) return;
    turn += 1;
    coming.forEach(([id, as]) => {
      if (!found.has(id)) found.set(id, { turn, as });
    });
  });
  return found;
}
