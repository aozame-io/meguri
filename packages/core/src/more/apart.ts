/** The kinds of Mermaid that are each read and mended in a way of its own, and not as those of `kind.ts`. */
import type { Thing } from '../model';
import { rewriteContexts } from '../written/contextMoves';
import { CONTEXT_HEADER, DYNAMIC, readContexts } from '../written/contexts';
import { contextTongue } from '../written/contextScribe';
import type { Keyed } from '../written/keys';
import { readIdeas } from '../written/mindmap';
import { scribedIdeas } from '../written/mindScribe';
import { ideaThings } from '../written/mindThings';
import { planned } from '../written/planScribe';
import { planThings } from '../written/planThings';
import { mendedBy, tellingOf, type Scope, type Scribed } from '../written/scribe';
import { readSequence } from '../written/sequence';
import { scribedScore } from '../written/sequenceScribe';
import { playedThings } from '../written/staged';
import { thingsOf, type Home } from '../written/things';

type Apart = {
  readonly header: RegExp;
  readonly things: (text: string, home: Home) => Thing[];
  readonly scribed: (text: string, scope: Scope, home: Home) => Scribed | undefined;
};

/** By a scribe that asks what a text of its own would tell. */
const asking =
  (
    scribe: (
      text: string,
      scope: Scope,
      told: Keyed,
      tell: (text: string) => Keyed | undefined,
    ) => Scribed | undefined,
  ): Apart['scribed'] =>
  (text, scope, home) => {
    const told = tellingOf(text, home);
    return told && scribe(text, scope, told, (next) => tellingOf(next, home));
  };
const contexts = (header: RegExp, isDynamic: boolean): Apart => {
  const scribe = { tongue: contextTongue(isDynamic), rewrite: rewriteContexts, isAnew: true };
  return {
    header,
    things: (text, home) => thingsOf(readContexts(text), home),
    scribed: (text, scope, home) => mendedBy(scribe, text, scope, home),
  };
};

export const APART: readonly Apart[] = [
  {
    header: /^sequenceDiagram\b/u,
    things: (text, home) => playedThings(readSequence(text), home),
    scribed: asking(scribedScore),
  },
  {
    header: /^mindmap(?!\S)/u,
    things: (text, home) => ideaThings(readIdeas(text).ideas, home),
    scribed: asking(scribedIdeas),
  },
  { header: /^gantt\b/iu, things: planThings, scribed: asking(planned) },
  contexts(DYNAMIC, true),
  contexts(CONTEXT_HEADER, false),
];
