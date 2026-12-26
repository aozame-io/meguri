/** What a drawing of something that runs in a cloud is made of: pictures of our own, for no provider in particular. */
import {
  arrow,
  box,
  ink,
  paper,
  ring,
  row,
  shade,
  size,
  solid,
  wave,
  type Device,
} from './deviceTools';
import type { Part } from './form';
import { closed, CLOSE, curve, ellipse, jump, line, open, type Path } from './path';

const SIZE = size(80, 80);
const device = (body: Path, ...on: readonly (readonly Part[])[]): Device => ({
  size: SIZE,
  body,
  on: on.flat(),
});
const CARD = box(4, 4, 72, 72, 8);
export const hexagon = (x: number, y: number, radius: number): Path => {
  const [far, half] = [radius * 0.87, radius / 2];
  return closed(
    [x, y - radius],
    [x + far, y - half],
    [x + far, y + half],
    [x, y + radius],
    [x - far, y + half],
    [x - far, y - half],
  );
};
const CLOUD: Path = [
  jump(20, 66),
  curve(0, 66, 0, 40, 18, 40),
  curve(16, 14, 50, 8, 56, 30),
  curve(84, 26, 84, 66, 62, 66),
  CLOSE,
];
const PAGE = closed([12, 2], [52, 2], [68, 18], [68, 78], [12, 78]);
const FOLD = open([52, 2], [52, 18], [68, 18]);
const DRUM: Path = [
  jump(8, 14),
  curve(8, -2, 72, -2, 72, 14),
  line(72, 66),
  curve(72, 82, 8, 82, 8, 66),
  CLOSE,
];
const RIM: Path = [jump(8, 14), curve(8, 30, 72, 30, 72, 14)];
const bolt = (x: number, y: number): Path =>
  closed(
    [x + 5, y - 17],
    [x - 11, y + 3],
    [x - 1, y + 3],
    [x - 5, y + 17],
    [x + 11, y - 3],
    [x + 1, y - 3],
  );
const bars = (x: number, y: number): Part[] =>
  solid(...[10, 18, 26].map((high, i) => box(x + i * 13, y - high, 7, high, 1)));

export const CLOUD_DEVICES = {
  cloudMachine: device(
    box(14, 14, 52, 52, 6),
    ink(
      ...row(4, 23, 11.3).flatMap((at) => [
        open([at, 4], [at, 14]),
        open([at, 66], [at, 76]),
        open([4, at], [14, at]),
        open([66, at], [76, at]),
      ]),
    ),
    shade(box(27, 27, 26, 26, 3)),
  ),
  cloudFunction: device(CARD, solid(bolt(40, 40))),
  cloudContainer: device(
    box(2, 16, 76, 48, 3),
    ink(...row(6, 14, 10.4).map((x) => open([x, 24], [x, 56]))),
  ),
  cloudCluster: device(hexagon(40, 22, 20), paper(hexagon(21, 56, 20), hexagon(59, 56, 20))),
  cloudRegistry: device(
    CARD,
    shade(box(14, 14, 24, 14, 2), box(42, 14, 24, 14, 2), box(14, 33, 24, 14, 2)),
    paper(box(42, 33, 24, 14, 2)),
    ink(open([14, 60], [66, 60])),
  ),
  cloudBucket: device(
    [jump(6, 14), line(16, 70), curve(20, 80, 60, 80, 64, 70), line(74, 14), CLOSE],
    paper(ellipse(6, 4, 68, 20)),
  ),
  cloudDisk: device(
    ring(40, 40, 36),
    ink(ring(40, 40, 24)),
    paper(ring(40, 40, 10)),
    solid(ring(40, 40, 2)),
  ),
  cloudFiles: device(
    closed([4, 12], [30, 12], [38, 22], [76, 22], [76, 70], [4, 70]),
    ink(...row(3, 38, 10).map((y) => open([16, y], [64, y]))),
  ),
  cloudArchive: device(
    closed([10, 28], [70, 28], [70, 74], [10, 74]),
    shade(box(4, 8, 72, 20, 2)),
    ink(open([30, 42], [50, 42])),
  ),
  cloudCache: device(DRUM, ink(RIM), solid(bolt(40, 50))),
  cloudWarehouse: device(DRUM, ink(RIM), bars(23, 66)),
  cloudQueue: device(
    box(2, 24, 76, 32, 4),
    shade(...row(3, 12, 20).map((x) => box(x, 32, 14, 16, 2))),
    ink(...arrow(24, 12, 32), ...arrow(24, 68, 32)),
  ),
  cloudTopic: device(
    ring(20, 40, 16),
    ink(open([36, 40], [60, 40]), open([33, 30], [60, 14]), open([33, 50], [60, 66])),
    paper(ring(68, 12, 8), ring(68, 40, 8), ring(68, 68, 8)),
  ),
  cloudStream: device(
    CARD,
    ink(
      ...row(3, 24, 16).map((y): Path => [
        jump(14, y),
        curve(26, y - 14, 32, y + 14, 42, y),
        curve(50, y - 12, 58, y + 12, 66, y),
      ]),
    ),
  ),
  cloudApi: device(
    CARD,
    ink(
      open([28, 26], [14, 40], [28, 54]),
      open([52, 26], [66, 40], [52, 54]),
      open([45, 22], [35, 58]),
    ),
  ),
  cloudGateway: device(hexagon(40, 40, 38), ink(...arrow(22, 31, 36), ...arrow(58, 49, -36))),
  cloudCdn: device(
    ring(40, 40, 28),
    ink(ellipse(28, 12, 24, 56), open([12, 40], [68, 40])),
    solid(ring(12, 20, 6), ring(68, 20, 6), ring(12, 62, 6), ring(68, 62, 6)),
  ),
  cloudDns: device(
    closed([8, 8], [62, 8], [74, 19], [62, 30], [8, 30]),
    paper(closed([72, 36], [18, 36], [6, 47], [18, 58], [72, 58])),
    ink(open([40, 30], [40, 36]), open([40, 58], [40, 78]), open([28, 78], [52, 78])),
  ),
  cloudNetwork: device(
    CLOUD,
    ink(open([40, 36], [28, 54]), open([40, 36], [52, 54])),
    solid(ring(40, 34, 5), ring(27, 54, 5), ring(53, 54, 5)),
  ),
  cloudKey: device(
    ring(24, 40, 20),
    ink(open([44, 40], [76, 40], [76, 54]), open([62, 40], [62, 50])),
    paper(ring(20, 40, 6)),
  ),
  cloudVault: device(
    CARD,
    ink(open([40, 12], [40, 68]), open([12, 40], [68, 40])),
    paper(ring(40, 40, 18)),
    solid(ring(40, 40, 4)),
    ink(open([18, 76], [18, 80]), open([62, 76], [62, 80])),
  ),
  cloudIdentity: device(
    box(2, 14, 76, 52, 5),
    shade(ring(24, 32, 8), [jump(10, 56), curve(10, 40, 38, 40, 38, 56), CLOSE]),
    ink(open([48, 30], [68, 30]), open([48, 42], [68, 42]), open([48, 54], [60, 54])),
  ),
  cloudMetrics: device(CARD, ink(open([14, 14], [14, 66], [66, 66])), bars(23, 58)),
  cloudLogs: device(PAGE, ink(FOLD, ...row(5, 30, 9).map((y) => open([22, y], [58, y])))),
  cloudAlert: device(
    [
      jump(8, 62),
      curve(20, 52, 14, 40, 18, 28),
      curve(22, 6, 58, 6, 62, 28),
      curve(66, 40, 60, 52, 72, 62),
      CLOSE,
    ],
    solid([jump(32, 66), curve(32, 78, 48, 78, 48, 66), CLOSE]),
  ),
  cloudSchedule: device(ring(40, 40, 36), ink(open([40, 16], [40, 40], [56, 50]))),
  cloudWorkflow: device(
    box(26, 2, 28, 20, 3),
    ink(open([40, 22], [40, 40]), open([16, 58], [16, 40], [64, 40], [64, 58])),
    paper(box(2, 58, 28, 20, 3), box(50, 58, 28, 20, 3)),
  ),
  cloudPipeline: device(
    closed([2, 24], [24, 24], [34, 40], [24, 56], [2, 56], [12, 40]),
    paper(closed([26, 24], [47, 24], [57, 40], [47, 56], [26, 56], [36, 40])),
    paper(closed([49, 24], [69, 24], [79, 40], [69, 56], [49, 56], [59, 40])),
  ),
  cloudModel: device(
    CARD,
    ink(
      ...[24, 56].flatMap((y) => [20, 40, 60].map((to) => open([20, y], [40, to]))),
      ...[20, 40, 60].map((y) => open([40, y], [60, 40])),
    ),
    solid(...[24, 56].map((y) => ring(20, y, 4)), ...[20, 40, 60].map((y) => ring(40, y, 4))),
    solid(ring(60, 40, 4)),
  ),
  cloudSensor: device(
    box(24, 28, 32, 32, 4),
    ink(
      wave(56, 44, 16, 1),
      wave(24, 44, 16, -1),
      open([40, 60], [40, 76]),
      open([28, 76], [52, 76]),
    ),
    solid(ring(40, 44, 5)),
  ),
} satisfies Readonly<Record<string, Device>>;
