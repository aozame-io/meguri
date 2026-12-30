/** How PlantUML numbers messages: `autonumber 10 5 "[000]"`, `autonumber 1.1`, `autonumber inc A`. */
import { saidIn } from './text';

export function numbering() {
  let isOn = false;
  let now = [1];
  let by = 1;
  let format: string | undefined;
  const written = (): string => {
    const [first = 0, ...rest] = now;
    if (format === undefined) return now.join('.');
    const last = rest.map((one) => `.${String(one)}`).join('');
    const place = /0+|#+/u.exec(format.replaceAll(/<[^>]*>/gu, ''))?.[0] ?? '';
    const number = place.startsWith('0')
      ? String(first).padStart(place.length, '0')
      : String(first);
    return saidIn(place === '' ? format : format.replace(place, () => number + last));
  };
  return {
    /** What stands behind `autonumber`. */
    set(what: string): void {
      const { words = '', said } =
        /^(?<words>[^"]*?) ?(?:"(?<said>.*)")?$/u.exec(what)?.groups ?? {};
      const [word = '', ...others] = words.toLowerCase().split(' ');
      if (word === 'inc') {
        const at = (others[0]?.codePointAt(0) ?? 97) - 97;
        // What stands behind it begins anew
        now = now.map((one, i) => (i === at ? one + 1 : i > at ? 1 : one));
        return;
      }
      isOn = word !== 'stop';
      if (!isOn) return;
      format = said ?? format;
      const isOnward = word === 'resume';
      const [start, step] = isOnward ? [undefined, others[0]] : [word, others[0]];
      if (start !== undefined) {
        now = /^\d+(?:[.:;,]\d+)*$/u.test(start) ? start.split(/\D/u).map(Number) : [1];
        by = 1;
        format = said;
      }
      if (Number(step) > 0) by = Number(step);
    },
    next(): string | undefined {
      if (!isOn) return undefined;
      const number = written();
      now = now.map((one, i) => (i === now.length - 1 ? one + by : one));
      return number;
    },
    /** Whether the number says all by itself, without a point behind it. */
    isFormed: (): boolean => format !== undefined,
  };
}
