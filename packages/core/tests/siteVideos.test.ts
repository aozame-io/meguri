/** The videos of a built page. */
import { expect, test } from 'bun:test';

import { guessed } from '../src/draw/text';
import type { Diagram } from '../src/model';
import { buildSite, type Site } from '../src/site/site';
import { thingId } from './ids';
import { button, drawn, leads, screen } from './siteSamples';

const built = (diagram: Diagram): Site => {
  const site = buildSite(diagram, { measure: guessed });
  if (site === undefined) throw new Error('nothing was built');
  return site;
};

test('videos begin something, and buttons control them', () => {
  const film = { src: 'data:video/webm;base64,ZG90cw==' };
  const { js } = built(
    drawn(
      screen('One', 0),
      screen('Two', 300),
      { ...button('clip', thingId('One'), 0), text: [], film },
      leads('clip', 'Two', { trigger: { on: 'end' } }),
      {
        ...button('b', thingId('One'), 100),
        deeds: [
          { does: 'film', how: 'by', time: -5000, film: thingId('clip') },
          { does: 'film', how: 'playOrPause', trigger: { on: 'down' } },
        ],
      },
    ),
  );
  expect(js).toMatch(/onVideo\('(?<name>[\w-]+)', null, \(\) => go\('two'\)\);/u);
  expect(js).toMatch(/onPress\('b', \(\) => direct\('[\w-]+', 'by', -5000\)\);/u);
  expect(js).toContain("onPointer('b', 'pointerdown', () => direct(null, 'playOrPause'));");
  expect(js).toContain('function onVideo');
  expect(js).toContain('function direct');
});

test('a video that is pressed to go on still plays, with what is on it', () => {
  const film = { src: 'data:video/webm;base64,ZG90cw==' };
  const clip = { ...button('clip', thingId('One'), 0), film };
  const { html } = built(
    drawn(
      screen('One', 0),
      screen('Two', 300),
      clip,
      leads('clip', 'Two'),
      { ...button('asked', thingId('One'), 60), text: [], film: { ...film, waits: true } },
      leads('asked', 'Two'),
      { ...button('free', thingId('One'), 120), film: { ...film, waits: true } },
    ),
  );
  const videos = html.match(/<video[^>]*>/gu) ?? [];
  expect(videos).toHaveLength(3);
  expect(html.match(/<button(?:(?!<\/button)[^])*<video/gu)).toHaveLength(2);
  expect(videos[0]).toContain('autoplay');
  expect(videos[1]).not.toMatch(/autoplay|controls/u);
  expect(videos[2]).toContain('controls');
});
