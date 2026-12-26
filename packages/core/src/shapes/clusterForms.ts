/** What runs in a cluster of containers, such as one of Kubernetes: pictures of our own, all on the same tile. */
import { hexagon } from './cloudForms';
import { arrow, box, ink, paper, ring, row, shade, size, solid, type Device } from './deviceTools';
import type { Part } from './form';
import { CLOSE, curve, ellipse, jump, line, open, type Path } from './path';

const device = (body: Path, ...on: readonly (readonly Part[])[]): Device => ({
  size: size(80, 80),
  body,
  on: on.flat(),
});
const TILE = hexagon(40, 40, 39);
const cube = (x: number, y: number, by: number): Part[] => [
  ...paper(hexagon(x, y, by)),
  ...ink(
    open([x - by * 0.87, y - by / 2], [x, y], [x + by * 0.87, y - by / 2]),
    open([x, y], [x, y + by]),
  ),
];
const clock = (x: number, y: number, by: number): Part[] => [
  ...paper(ring(x, y, by)),
  ...ink(open([x, y - by * 0.6], [x, y], [x + by * 0.5, y])),
];
export const CLUSTER_DEVICES = {
  kubePod: device(TILE, cube(40, 40, 20)),
  kubeDeployment: device(
    TILE,
    ink([jump(23, 46), curve(14, 16, 58, 8, 60, 34)], open([50, 28], [60, 36], [66, 25])),
    cube(40, 44, 13),
  ),
  kubeReplicas: device(TILE, cube(30, 30, 11), cube(50, 30, 11), cube(40, 52, 11)),
  kubeStateful: device(
    TILE,
    cube(40, 28, 12),
    paper(ellipse(26, 44, 28, 8)),
    ink([jump(26, 48), line(26, 58), curve(26, 64, 54, 64, 54, 58), line(54, 48)]),
  ),
  kubeDaemon: device(
    TILE,
    cube(40, 28, 11),
    ink(open([20, 48], [60, 48])),
    shade(box(20, 53, 11, 9, 1), box(34.5, 53, 11, 9, 1), box(49, 53, 11, 9, 1)),
  ),
  kubeJob: device(TILE, cube(34, 38, 15), solid(ring(56, 54, 3), ring(48, 60, 3), ring(60, 44, 3))),
  kubeCronJob: device(TILE, cube(32, 34, 14), clock(52, 52, 11)),
  kubeService: device(
    TILE,
    ink(open([40, 32], [40, 42]), open([22, 52], [22, 42], [58, 42], [58, 52])),
    paper(box(30, 20, 20, 12, 2), box(15, 52, 14, 10, 2), box(33, 52, 14, 10, 2)),
    paper(box(51, 52, 14, 10, 2)),
    ink(open([40, 42], [40, 52])),
  ),
  kubeIngress: device(
    TILE,
    paper(box(42, 22, 20, 36, 2)),
    ink(...arrow(14, 40, 38), open([52, 28], [57, 28]), open([52, 52], [57, 52])),
  ),
  kubeConfig: device(
    TILE,
    paper(box(24, 20, 32, 40, 2)),
    ink(...row(3, 30, 10).map((y) => open([30, y], [50, y]))),
    solid(ring(35, 30, 3), ring(45, 40, 3), ring(38, 50, 3)),
  ),
  kubeSecret: device(
    TILE,
    ink([jump(31, 38), line(31, 30), curve(31, 16, 49, 16, 49, 30), line(49, 38)]),
    shade(box(25, 37, 30, 23, 3)),
    solid(ring(40, 48, 3)),
  ),
  kubeVolume: device(
    TILE,
    shade([jump(22, 28), line(22, 52), curve(22, 64, 58, 64, 58, 52), line(58, 28), CLOSE]),
    paper(ellipse(22, 20, 36, 15)),
  ),
  kubeClaim: device(
    TILE,
    paper(ellipse(22, 18, 36, 12)),
    ink([jump(22, 24), line(22, 40), curve(22, 49, 58, 49, 58, 40), line(58, 24)]),
    ink(...arrow(26, 58, 28)),
  ),
  kubeNode: device(
    TILE,
    shade(box(20, 22, 40, 15, 2), box(20, 43, 40, 15, 2)),
    solid(ring(27, 29.5, 2.5), ring(27, 50.5, 2.5)),
    ink(open([36, 29.5], [54, 29.5]), open([36, 50.5], [54, 50.5])),
  ),
  kubeNamespace: device(TILE, [
    { path: box(18, 22, 44, 36, 2), as: 'ink', pen: { dash: [4, 3] } },
    ...cube(40, 40, 11),
  ]),
  kubeScaler: device(TILE, cube(40, 40, 10), ink(...arrow(28, 40, -13), ...arrow(52, 40, 13))),
  kubeAccount: device(
    TILE,
    shade(ring(40, 30, 9), [jump(22, 60), curve(22, 38, 58, 38, 58, 60), CLOSE]),
  ),
} satisfies Readonly<Record<string, Device>>;
