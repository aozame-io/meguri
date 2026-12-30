/** Diagrams of PlantUML. Most kinds begin with `@startuml`: which one it is shows in what is written after that. */
import { DiagramError } from '../file/error';
import type { Thing } from '../model';
import { ideaThings } from '../written/mindThings';
import type { Sketch } from '../written/sketch';
import { playedThings } from '../written/staged';
import { thingsOf, type Home } from '../written/things';
import { readActivity } from './activity';
import { readC4 } from './c4';
import { cleaned } from './cleaned';
import { isData, readData } from './data';
import { readGantt } from './gantt';
import { ganttThings } from './ganttThings';
import { ideasKind, readPlantIdeas } from './ideas';
import { readOldActivity } from './oldActivity';
import { readSequence } from './sequence';
import { readStates } from './states';
import { readThings } from './things';

const isGantt = (text: string): boolean => /^[^\S\n]*@startgantt\b/mu.test(text);

type Reader = (text: string) => (home: Home) => Thing[];
const sketched =
  (read: (text: string) => Sketch): Reader =>
  (text) => {
    const sketch = read(text);
    return (home) => thingsOf(sketch, home);
  };
/** `A -> B` alone is a message, as it is for PlantUML. */
const READERS: readonly Reader[] = [
  (text) => {
    const script = readSequence(text);
    return (home) => playedThings(script, home);
  },
  sketched(readThings),
  sketched(readC4),
  sketched(readStates),
  sketched(readActivity),
  sketched(readOldActivity),
];

/** The things of the first kind that has a word for every line. If none has, the one that came furthest says where it stopped. */
export function plantThings(text: string, home: Home): Thing[] {
  const clean = cleaned(text);
  const ideas = ideasKind(clean);
  if (ideas !== undefined) return ideaThings(readPlantIdeas(clean), home, ideas);
  if (isGantt(clean)) return ganttThings(readGantt(clean), home);
  if (isData(clean)) return thingsOf(readData(clean), home);
  let furthest = new DiagramError('the text has nothing to draw in it');
  // oxlint-disable-next-line no-restricted-syntax -- stops at the first kind that can read it all
  for (const read of READERS) {
    try {
      return read(clean)(home);
    } catch (error) {
      if (!(error instanceof DiagramError)) throw error;
      if ((error.line ?? 0) > (furthest.line ?? 0)) furthest = error;
    }
  }
  throw furthest;
}
