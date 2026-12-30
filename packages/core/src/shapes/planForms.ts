/** What stands on the plan of a floor, seen from above. Drawn by us; files ask for them by name. */
import { box, ink, inks, lengthOf, type Form, type Params } from './form';
import { closed, jump, line, open, type Path } from './path';
import { around } from './turns';
import { writtenForms } from './written';

const thick = (params: Params, most: number): number => lengthOf(params, 'wallThickness', 10, most);
/** How thick the leaf of a door is. */
const LEAF = 5;
/** A door that is hinged at `x` and opens downwards, as wide as `wide`: to the left when that is less than 0. */
const swing = (x: number, wide: number): Path => [
  jump(x + wide, LEAF),
  ...(wide > 0
    ? around([x, LEAF, wide, wide], 0.25, 0.5)
    : around([x, LEAF, -wide, -wide], 0.75, 0.5)),
  line(x, LEAF),
];
const leaf = (w: number): Path => closed([0, 0], [w, 0], [w, LEAF], [0, LEAF]);

const DRAWN: Readonly<Record<string, Form>> = {
  wall: {
    outline(w, h, params) {
      const by = thick(params, h);
      const y = (h - by) / 2;
      return closed([0, y], [w, y], [w, y + by], [0, y + by]);
    },
  },
  wallCorner: {
    outline(w, h, params) {
      const by = thick(params, Math.min(w, h));
      return closed([0, 0], [w, 0], [w, by], [by, by], [by, h], [0, h]);
    },
  },
  wallU: {
    outline(w, h, params) {
      const by = thick(params, Math.min(w / 2, h));
      return closed([0, 0], [w, 0], [w, h], [w - by, h], [w - by, by], [by, by], [by, h], [0, h]);
    },
  },
  room: {
    outline(w, h, params) {
      const by = thick(params, Math.min(w, h) / 2);
      const [x, y] = [w - by, h - by];
      return [...box(w, h), ...closed([by, by], [by, y], [x, y], [x, by])];
    },
    inside(w, h, params) {
      const by = thick(params, Math.min(w, h) / 2);
      return { x: by, y: by, width: w - 2 * by, height: h - 2 * by };
    },
  },
  window: {
    outline(w, h, params) {
      const by = thick(params, h);
      const y = (h - by) / 2;
      return closed([0, y], [w, y], [w, y + by], [0, y + by]);
    },
    on: (w, h) => inks(open([0, h / 2], [w, h / 2])),
  },
  doorLeft: { outline: leaf, on: (w) => [ink(swing(0, w))] },
  doorRight: { outline: leaf, on: (w) => [ink(swing(w, -w))] },
  doorDouble: {
    outline: leaf,
    on: (w) => [ink(open([w / 2, 0], [w / 2, LEAF])), ink(swing(0, w / 2)), ink(swing(w, -w / 2))],
  },
  stairs: {
    outline: box,
    on(w, h) {
      const [count, y] = [Math.max(1, Math.round(w / 25) - 1), h / 2];
      const last = (w * count) / (count + 1);
      return inks(
        ...Array.from({ length: count }, (_, i) => {
          const x = (w * (i + 1)) / (count + 1);
          return open([x, 0], [x, h]);
        }),
        open([0, y], [w, y]),
        open([last, 0], [w, y], [last, h]),
      );
    },
  },
  stairsRest: {
    outline: box,
    on(w, h) {
      const [rest, y] = [Math.max(0, w - h / 2), h / 2];
      const count = Math.max(1, Math.round(rest / 25));
      return inks(
        ...Array.from({ length: count }, (_, i) => {
          const x = (rest * (i + 1)) / count;
          return open([x, 0], [x, h]);
        }),
        open([0, y], [w, y]),
        open([w, 0], [rest, y], [w, h]),
      );
    },
  },
};

export const PLAN_FORMS: readonly (readonly [string, Form])[] = [
  ...Object.entries(DRAWN).map(([name, form]) => [`mxgraph.floorplan.${name}`, form] as const),
  ...writtenForms(
    'floorplan',
    `
office_chair:|+R 14 14 72 72|+M 8 30L 18 30 18 74 8 74Z|+M 82 30L 92 30 92 74 82 74Z|+M 14 14C 30 0 70 0 86 14L 86 24C 70 12 30 12 14 24Z
chair:|+M 8 20L 92 20 92 92C 92 98 86 100 80 100L 20 100C 14 100 8 98 8 92Z|+M 0 0L 100 0 100 20 0 20Z
workstation:|+R 0 0 100 55|+R 32 6 36 8|R 28 26 44 16|+O 50 78 18 20|M 32 88C 38 104 62 104 68 88
plant:O 50 50 50 50|O 50 50 12 12|M 50 38C 38 24 42 12 50 4C 58 12 62 24 50 38M 50 62C 38 76 42 88 50 96C 58 88 62 76 50 62M 38 50C 24 38 12 42 4 50C 12 58 24 62 38 50M 62 50C 76 38 88 42 96 50C 88 58 76 62 62 50
dresser:.|M 50 0L 50 100|O 44 88 2 4|O 56 88 2 4
couch:.|M 0 25L 100 25M 10 25L 10 100M 90 25L 90 100M 50 25L 50 100
sofa:.|M 0 25L 100 25M 15 25L 15 100M 85 25L 85 100
toilet:|+R 10 0 80 28|+M 25 28L 75 28C 100 50 90 100 50 100C 10 100 0 50 25 28Z|O 50 64 24 26
sink_1:.|O 50 56 38 34|O 50 56 4 5|R 46 4 8 22
sink_2:M 0 0L 100 0 100 40C 100 80 80 100 50 100C 20 100 0 80 0 40Z|O 50 54 34 32|O 50 54 4 5|R 46 4 8 20
sink_22:.|R 12 24 76 64|O 50 56 4 5|R 46 4 8 24
sink_double:.|R 6 24 40 66|R 54 24 40 66|O 26 57 3 5|O 74 57 3 5|R 48 4 4 30
flat_tv:|+R 0 0 100 45|+M 38 45L 62 45 66 100 34 100Z
crt_tv:M 0 60L 20 0 80 0 100 60 100 100 0 100Z|M 0 60L 100 60
refrigerator:.|M 0 88L 100 88|R 8 91 4 6
range_1:.|O 27 30 15 15|O 73 30 15 15|O 27 72 15 15|O 73 72 15 15|O 27 30 7 7|O 73 30 7 7|O 27 72 7 7|O 73 72 7 7
range_2:.|M 0 84L 100 84|O 27 24 15 15|O 73 24 15 15|O 27 62 15 15|O 73 62 15 15|O 20 92 3 4|O 40 92 3 4|O 60 92 3 4|O 80 92 3 4
bookcase:.|M 0 14L 100 14M 25 14L 25 100M 50 14L 50 100M 75 14L 75 100
floor_lamp:O 50 50 50 50|O 50 50 22 22|M 50 0L 50 28M 50 72L 50 100M 0 50L 28 50M 72 50L 100 50
desk_corner:M 0 0L 100 0 100 45 45 45 45 100 0 100Z
desk_corner_2:M 0 0L 100 0 100 40 60 40C 48 40 40 48 40 60L 40 100 0 100Z
shower:.|R 6 6 88 88|M 6 6L 94 94M 94 6L 6 94|+O 50 50 6 6
bathtub:.|M 8 14L 74 14C 100 14 100 86 74 86L 8 86Z|O 18 50 3 6
bathtub2:.|M 24 10L 76 10C 96 10 96 90 76 90L 24 90C 4 90 4 10 24 10Z|O 50 50 3 5
bed_single:.|R 15 5 70 20|M 0 32L 100 32M 0 44L 100 32
bed_double:.|R 7 5 38 20|R 55 5 38 20|M 0 32L 100 32M 0 44L 100 32
water_cooler:.|O 50 42 34 34|R 30 84 14 10|R 56 84 14 10
table:.|R 5 5 90 90
copier:.|M 0 20L 100 20M 70 20L 70 100|R 12 34 46 50|R 76 28 18 24
laptop:|+R 0 0 100 44|+M 0 44L 100 44 100 100 0 100Z|R 10 52 80 24|R 36 82 28 12
printer:|+R 0 20 100 60|+R 20 0 60 30|+R 20 66 60 34|O 90 32 3 4
fireplace:M 0 0L 100 0 100 100 85 100 75 40 25 40 15 100 0 100Z|M 15 100L 85 100
piano:M 0 0L 0 100 100 100 100 62C 100 40 72 46 62 28C 52 6 32 0 0 0Z|M 0 82L 100 82M 14 82L 14 100M 28 82L 28 100M 42 82L 42 100M 56 82L 56 100M 70 82L 70 100M 84 82L 84 100
elevator:.|M 0 0L 100 100M 100 0L 0 100
doorSliding:|+R 0 0 55 50|+R 45 50 55 50
doorByPass:|+R 0 0 55 50|+R 45 50 55 50
`,
  ),
];
