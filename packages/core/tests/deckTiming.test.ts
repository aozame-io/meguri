import { expect, test } from 'bun:test';

import { preset, slideWith, sp } from './deckSamples';

type Effect = readonly [id: number, preset: string, begins?: string, kind?: string];
const effect = ([id, number, begins = 'clickEffect', kind = 'entr']: Effect): string =>
  `<p:par><p:cTn presetID="${number}" presetClass="${kind}" nodeType="${begins}"><p:childTnLst><p:set><p:cBhvr><p:cTn/><p:tgtEl><p:spTgt spid="${String(id)}"/></p:tgtEl></p:cBhvr></p:set></p:childTnLst></p:cTn></p:par>`;
/** Each list is what one press does. */
const clock = (presses: readonly (readonly Effect[])[]): string =>
  `<p:timing><p:tnLst><p:par><p:cTn nodeType="tmRoot"><p:childTnLst><p:seq><p:cTn nodeType="mainSeq"><p:childTnLst>${presses
    .map(
      (effects) =>
        `<p:par><p:cTn><p:childTnLst><p:par><p:cTn><p:childTnLst>${effects.map(effect).join('')}</p:childTnLst></p:cTn></p:par></p:childTnLst></p:cTn></p:par>`,
    )
    .join('')}</p:childTnLst></p:cTn></p:seq></p:childTnLst></p:cTn></p:par></p:tnLst></p:timing>`;
async function comes(...presses: (readonly Effect[])[]) {
  const boxes = [2, 3, 4].map((id) => sp(id, { box: [0, 0, 9, 9], form: preset('rect') })).join('');
  const { things } = await slideWith(boxes, { after: clock(presses) });
  return Object.fromEntries(
    things.flatMap(({ id, enters }) => (enters === undefined ? [] : [[id, enters]])),
  );
}

test('each press shows its things, in their way', async () => {
  expect(
    await comes(
      [[3, '1']],
      [
        [2, '10'],
        [4, '42', 'withEffect'],
      ],
    ),
  ).toEqual({
    s3: { turn: 1, as: 'once' },
    s2: { turn: 2, as: 'fade' },
    s4: { turn: 2, as: 'rise' },
  });
});
test('a way that is not known here is a slow one', async () => {
  expect(await comes([[2, '55']])).toEqual({ s2: { turn: 1, as: 'fade' } });
});
test('what goes away or shakes takes no press', async () => {
  expect(
    await comes([[2, '1', 'clickEffect', 'exit']], [[3, '1', 'clickEffect', 'emph']], [[4, '1']]),
  ).toEqual({ s4: { turn: 1, as: 'once' } });
});
test('what comes without a press is there from the beginning', async () => {
  expect(await comes([[2, '1', 'afterEffect']], [[3, '1']])).toEqual({
    s3: { turn: 1, as: 'once' },
  });
});
test('a thing that comes twice comes the first time', async () => {
  expect(
    await comes(
      [[2, '1']],
      [
        [2, '10'],
        [3, '10', 'withEffect'],
      ],
    ),
  ).toEqual({
    s2: { turn: 1, as: 'once' },
    s3: { turn: 2, as: 'fade' },
  });
});
test('what is for nothing on the slide is passed over', async () => {
  expect(await comes([[99, '1']], [[2, '1']])).toHaveProperty('s2');
});
