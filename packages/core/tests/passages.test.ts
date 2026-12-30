/** How one screen takes the place of another while a drawing is tried. */
import { afterEach, describe, expect, test } from 'bun:test';

import { flush, setupDom } from '../../../tests/dom';
import { readDiagram, writeDiagram } from '../src/file/open';
import type { Thing } from '../src/model';
import { createPlayer, type Player } from '../src/play/player';
import { thingId } from './ids';
import { all, line, of, one, pageOf, part, shape } from './playSamples';

setupDom();

describe('the ways from screen to screen', () => {
  let player: Player | undefined;
  afterEach(() => {
    player?.destroy();
    document.body.replaceChildren();
  });
  const over = { as: 'over', side: 'bottom', time: 20 } as const;
  const ORDER: readonly Thing[] = [
    shape(thingId('order'), 0),
    part('cancel', 20, 300),
    shape(thingId('ask'), 400, { box: { x: 400, y: 0, width: 200, height: 100 } }),
    part('no', 420, 20),
    shape(thingId('list'), 800),
    line('cancel', 'ask', { passage: over }),
    line('no', 'order', { passage: { as: 'fade', time: 20 } }),
    line('ask', 'list', { passage: { as: 'push', time: 20 } }),
  ];
  const open = (): Player => {
    const host = document.createElement('div');
    Object.defineProperties(host, { clientWidth: { value: 300 }, clientHeight: { value: 400 } });
    document.body.append(host);
    player = createPlayer(host, { page: pageOf(...ORDER), start: thingId('order') });
    return player;
  };
  const still = (): Promise<void> => flush(60);
  const screens = () =>
    all('.meguri-play').map((frame) => [
      frame.getAttribute('aria-label'),
      frame.hasAttribute('inert'),
    ]);
  const go = ({ moves, go: follow }: Player, to: string): void => {
    const move = moves().find((each) => each.to === to);
    if (move === undefined) throw new Error('no move');
    follow(move);
  };

  test('what lies over a screen leaves it there, and goes with a press beside it or a line back', async () => {
    const played = open();
    go(played, 'ask');
    expect(screens()).toEqual([
      ['order', true],
      ['ask', false],
    ]);
    // At the lower side of the screen, which stands in the middle
    expect(all('.meguri-play')[1]?.style.transform).toBe('translate(50px, 300px) scale(1)');
    one('.meguri-play-shade').click();
    await still();
    expect([screens(), played.canGoBack()]).toEqual([[['order', false]], false]);
    go(played, 'ask');
    go(played, 'order');
    await still();
    expect([screens(), played.canGoBack()]).toEqual([[['order', false]], false]);
  });

  test('from there to another screen both go, and the way back brings both', async () => {
    const played = open();
    go(played, 'ask');
    go(played, 'list');
    // While they move, both are there
    expect(screens()).toHaveLength(3);
    await still();
    expect(screens()).toEqual([['list', false]]);
    played.back();
    await still();
    expect(screens().map(([name]) => name)).toEqual(['order', 'ask']);
    expect(all('.meguri-player > *').map(({ className }) => className)).toEqual([
      'meguri-play',
      'meguri-play-shade',
      'meguri-play',
    ]);
  });

  test('both forms of files keep it, and a line back turns it around', async () => {
    const passage = { as: 'push', side: 'top', time: 450 } as const;
    const both = line('order', 'list', {
      passage,
      start: { head: 'classic', size: 6, filled: true },
    });
    const page = pageOf(shape(thingId('order'), 0), shape(thingId('list'), 400), both);
    await Promise.all(
      (['json', 'drawio'] as const).map(async (form) => {
        const read = await readDiagram(writeDiagram({ pages: [page], kept: undefined }, form));
        expect(read.pages[0]?.things.find(({ kind }) => kind === 'line')).toMatchObject({
          passage,
        });
      }),
    );
    const { from } = of(...page.things.slice(1));
    expect(from(thingId('order'))[0]?.passage).toEqual(passage);
    expect(from(thingId('list'))[0]?.passage).toEqual({ ...passage, side: 'bottom' });
  });
});
