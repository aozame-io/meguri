/** Diagrams of PlantUML. Most kinds begin with `@startuml`: which one it is shows in what is written after that. */
import { DiagramError } from '../file/error';
import type { Thing } from '../model';
import { ideaThings } from '../written/mindThings';
import type { Sketch } from '../written/sketch';
import { playedThings } from '../written/staged';
import { thingsOf, type Home } from '../written/things';
import { readActivity } from './activity';
import { ideasKind, readPlantIdeas } from './ideas';
import { readSequence } from './sequence';
import { readStates } from './states';
import { cleaned } from './text';
import { readThings } from './things';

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
  sketched(readStates),
  sketched(readActivity),
];

/** The things of the first kind that has a word for every line. If none has, the one that came furthest says where it stopped. */
export function plantThings(text: string, home: Home): Thing[] {
  const clean = cleaned(text);
  const ideas = ideasKind(clean);
  if (ideas !== undefined) return ideaThings(readPlantIdeas(clean), home, ideas);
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
