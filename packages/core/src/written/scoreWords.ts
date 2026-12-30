import { spelledOpen } from './saying';
/** How the steps of a sequence diagram are written. */
import type { Company, Player, Step } from './script';
import { FIGURES } from './sequence';

const ARROWS: Readonly<Record<string, string>> = {
  block: '->>',
  open: '-)',
  cross: '-x',
  none: '->',
};
const PARTS: Readonly<Record<string, string>> = { par: 'and', critical: 'option' };

const said = (label: string): string => spelledOpen(label, /;/gu);
const behind = (word: string, label: string): string =>
  label === '' ? word : `${word} ${said(label)}`;

export const isPlayerName = (text: string): boolean =>
  /^[\p{L}_][\p{L}\p{N}_]*$/u.test(text) &&
  !/^(?:participant|actor|create|destroy|activate|deactivate|note|over|left|right|autonumber|box|rect|loop|alt|else|opt|par|par_over|and|critical|option|break|end|as|title|links?|properties|details|acctitle|accdescr|sequencediagram)$/iu.test(
    text,
  );

/** `sign` is for one who begins (`+`) or ends (`-`) to work with a message, and `word` for the frame that a part is in. */
export function stepText(step: Step, { sign = '', word = '' } = {}): string {
  switch (step.kind) {
    case 'message': {
      const arrow = step.start === 'none' ? (ARROWS[step.end] ?? '->>') : '<<->>';
      const line = step.isDashed ? arrow.replace('-', '--') : arrow;
      return `${step.from}${line}${sign}${step.to}: ${said(step.label)}`.trimEnd();
    }
    case 'note': {
      const side = step.side === 'over' ? 'over' : `${step.side} of`;
      return `Note ${side} ${step.of.join(',')}: ${said(step.label)}`.trimEnd();
    }
    case 'work': {
      return `${step.begins ? 'activate' : 'deactivate'} ${step.id}`;
    }
    case 'comes': {
      return `create participant ${step.id}`;
    }
    case 'goes': {
      return `destroy ${step.id}`;
    }
    case 'open': {
      return step.fill === undefined
        ? behind(step.word, step.label)
        : `rect ${step.fill === 'none' ? 'transparent' : step.fill}`;
    }
    case 'part': {
      return behind(PARTS[word] ?? 'else', step.label);
    }
    case 'close': {
      break;
    }
  }
  return 'end';
}

export function playerText({ id, label, figure }: Player): string {
  const type = Object.keys(FIGURES).find((name) => FIGURES[name] === figure);
  const name = label === id ? '' : ` as ${label === '' ? '#nbsp;' : said(label)}`;
  if (type === undefined || type === 'actor') return `${type ?? 'participant'} ${id}${name}`;
  return `participant ${id}@{ "type": "${type}" }${name}`;
}
export const companyText = ({ label, fill }: Company): string =>
  behind(`box ${fill ?? 'transparent'}`, label);
