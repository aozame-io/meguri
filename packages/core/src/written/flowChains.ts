import type { Chain, Mention } from './flowItems';
/** The chains of a flowchart of Mermaid, `A --> B & C --> D`, without the lines and names that are gone. */
import type { Plan } from './flowPlan';
import { linkText } from './flowWords';

const pairsOf = (from: readonly Mention[], to: readonly Mention[]): [Mention, Mention][] =>
  from.flatMap((a) => to.map((b): [Mention, Mention] => [a, b]));

type Between = {
  readonly key: string;
  readonly a: Mention;
  readonly b: Mention;
  raw: string | undefined;
};
type Step = {
  /** The lines that a link stands for, with how each is written now if it stays between the same two. */
  readonly lines: readonly Between[];
  /** How the link is written, when that is the same for all that stays. */
  readonly raw: string | undefined;
  readonly isAsWritten: boolean;
};
function stepsOf(
  chain: Chain,
  lists: readonly (readonly Mention[])[],
  group: string | undefined,
  plan: Plan,
): Step[] {
  const { was, now, numbers, isKept } = plan;
  return chain.links.map((link, i) => {
    const first = numbers.get(link) ?? 0;
    const lines = pairsOf(chain.lists[i] ?? [], chain.lists[i + 1] ?? []).map(([a, b], n) => {
      const key = String(first + n);
      const [before, edge] = [was.edges.get(key), now.edges.get(key)];
      const isBetween = isKept(a, group) && isKept(b, group);
      // One that only holds two together is not on the page
      if (before === undefined) return { key, a, b, raw: isBetween ? link.raw : undefined };
      const stays = edge?.from === before.from && edge.to === before.to && isBetween;
      return { key, a, b, raw: stays ? linkText(link, edge, before) : undefined };
    });
    const ends = new Set(pairsOf(lists[i] ?? [], lists[i + 1] ?? []).flat());
    const inside = lines.filter(({ a, b }) => ends.has(a) && ends.has(b));
    const raw = inside[0]?.raw;
    const isIntact = raw !== undefined && inside.every((line) => line.raw === raw);
    return { lines, raw: isIntact ? raw : undefined, isAsWritten: raw === link.raw };
  });
}

/** The statements that a chain becomes: the same one, or several where it falls apart. */
export function chainTexts(chain: Chain, group: string | undefined, plan: Plan): string[] {
  const { isKept, dressOf, isRedressed, isNamed, mentioned, wrote, lay, joined } = plan;
  const lists = chain.lists.map((list) => list.filter((one) => isKept(one, group)));
  const steps = stepsOf(chain, lists, group, plan);
  if (
    lists.every((list, i) => list.length === chain.lists[i]?.length) &&
    steps.every(({ raw, isAsWritten }) => raw !== undefined && isAsWritten) &&
    !lists.flat().some(isRedressed)
  ) {
    lists.flat().forEach(({ id }) => mentioned(id, group));
    steps.forEach(({ lines }) => lines.forEach(({ key }) => lay(key)));
    return [chain.raw];
  }
  const { lead = '' } = chain;
  const isNamedElsewhere = (id: string): boolean =>
    isNamed(id, group) || (group === undefined && joined.has(id));
  const texts: string[] = [];
  const done = new Set<Mention>();
  const write = (mention: Mention): string => {
    done.add(mention);
    return wrote(mention, group);
  };
  let run: { lists: (readonly Mention[])[]; raws: string[]; keys: string[] } = {
    lists: [lists[0] ?? []],
    raws: [],
    keys: [],
  };
  const flush = (): void => {
    if (run.raws.length === 0) {
      run.lists.flat().forEach((mention) => {
        const { id, wears } = mention;
        // A name alone says nothing where another place names it as well
        const isIdle =
          lead === '' && dressOf(mention) === '' && wears === '' && isNamedElsewhere(id);
        if (!done.has(mention) && !isIdle) texts.push(write(mention));
      });
      return;
    }
    const names = run.lists.map((list) => list.map(write).join(' & '));
    texts.push(
      names.map((one, i) => (i === 0 ? one : `${run.raws[i - 1] ?? ''} ${one}`)).join(' '),
    );
    run.keys.forEach(lay);
  };
  steps.forEach(({ lines, raw }, i) => {
    const list = lists[i + 1] ?? [];
    const stays = lines.filter((line) => line.raw !== undefined);
    if (raw !== undefined) {
      run.lists.push(list);
      run.raws.push(raw);
      run.keys.push(...stays.map(({ key }) => key));
      return;
    }
    if (run.raws.length > 0) flush();
    // The first line that names one says all of it, unless the chain goes on from there
    const goesOn = steps[i + 1]?.raw !== undefined;
    stays.forEach(({ key, a, b, raw: link = '' }) => {
      const [from, to] = [a, b].map((one) => {
        if (!done.has(one) && !(one === b && goesOn)) return write(one);
        mentioned(one.id, group);
        return one.id;
      });
      texts.push(`${from ?? ''} ${link} ${to ?? ''}`);
      lay(key);
    });
    if (run.raws.length === 0) flush();
    run = { lists: [list], raws: [], keys: [] };
  });
  flush();
  return texts.map((one) => `${lead}${one}`);
}
