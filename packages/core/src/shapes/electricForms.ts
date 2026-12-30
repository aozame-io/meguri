/** Signs of circuits that files ask for by name: gates, parts, switches and ladders. Drawn by us, after how they are commonly drawn. */
import { wordIn } from './bpmnWords';
import { box, inks, type Form, type Params } from './form';
import { written, writtenForms } from './written';

/** Bodies of the gates, which leave a fifth on both sides for their wires. */
const AND = 'M 20 0L 50 0C 90 0 90 100 50 100L 20 100Z';
const OR = 'M 15 0L 38 0C 60 0 74 25 80 50C 74 75 60 100 38 100L 15 100C 26 70 26 30 15 0Z';
const BUFFER = 'M 20 0L 80 50 20 100Z';
const TWO = 'M 0 25L 20 25M 0 75L 20 75';
const [OUT, NOT] = ['M 80 50L 100 50', '+O 83.5 50 3.5 5.5|M 87 50L 100 50'];
const EXTRA = 'M 10 0C 21 30 21 70 10 100';
const GATES: Readonly<Record<string, string>> = {
  and: `${AND}|${TWO}|${OUT}`,
  nand: `${AND}|${TWO}|${NOT}`,
  or: `${OR}|${TWO}|${OUT}`,
  nor: `${OR}|${TWO}|${NOT}`,
  xor: `${OR}|${EXTRA}|${TWO}|${OUT}`,
  xnor: `${OR}|${EXTRA}|${TWO}|${NOT}`,
  buffer: `${BUFFER}|M 0 50L 20 50|${OUT}`,
  buffer2: `${BUFFER}|M 0 50L 20 50|${OUT}`,
  inverter: `${BUFFER}|M 0 50L 20 50|${NOT}`,
  inverter_2: `${BUFFER}|M 0 50L 20 50|${NOT}`,
  schmitt_trigger: `${BUFFER}|M 0 50L 20 50|${OUT}|M 28 62L 42 62 42 40 54 40M 36 62L 36 40 42 40`,
  inverting_contact: 'O 50 50 50 50',
};
const PIN = 'M 0 25L 14 25M 0 75L 14 75M 86 25L 100 25M 86 75L 100 75';
const COIL = [0, 1, 2, 3]
  .map((i) => `C ${20 + i * 15} 20 ${35 + i * 15} 20 ${35 + i * 15} 50`)
  .join('');

const NEGATED = { and: 'nand', or: 'nor', xor: 'xnor' } as const;
const KNOWN = new Map(Object.entries(GATES).map(([name, drawing]) => [name, written(drawing)]));
/** The gate that its numbers say. */
const gate: Form['outline'] = (w, h, params) => gateOf(params).outline(w, h, params);
function gateOf(params: Params): Form {
  const name = wordIn(params, 'operation') ?? 'and';
  return KNOWN.get(params['negating'] === 1 ? NEGATED[name] : name) ?? { outline: box };
}

export const ELECTRIC_FORMS: readonly (readonly [string, Form])[] = [
  ...[...KNOWN].map(([name, form]) => [`mxgraph.electrical.logic_gates.${name}`, form] as const),
  [
    'mxgraph.electrical.logic_gates.logic_gate',
    { outline: gate, on: (w, h, params) => gateOf(params).on?.(w, h, params) ?? [] },
  ],
  [
    'mxgraph.electrical.logic_gates.dual_inline_ic',
    {
      outline: box,
      on(w, h) {
        const count = Math.max(1, Math.min(100, Math.round(h / 20)));
        const x = Math.min(20, w / 4);
        return Array.from({ length: count }, (_, i) => (h * (i + 0.5)) / count).flatMap((y) =>
          inks([
            { by: 'jump', to: { x: 0, y } },
            { by: 'line', to: { x, y } },
            { by: 'jump', to: { x: w - x, y } },
            { by: 'line', to: { x: w, y } },
          ]),
        );
      },
    },
  ],
  ...writtenForms(
    'electrical',
    `
logic_gates.rs_latch:|+R 14 0 72 100|${PIN}
logic_gates.synchronous_rs_latch:|+R 14 0 72 100|${PIN}M 0 50L 14 50|M 14 42L 24 50 14 58
logic_gates.d_type_flip-flop:|+R 14 0 72 100|${PIN}|M 14 67L 24 75 14 83
diodes.diode:|+M 30 0L 70 50 30 100Z|M 0 50L 30 50M 70 0L 70 100M 70 50L 100 50
diodes.zener_diode_1:|+M 30 0L 70 50 30 100Z|M 0 50L 30 50M 62 0L 70 8 70 92 78 100M 70 50L 100 50
diodes.schottky_diode:|+M 30 0L 70 50 30 100Z|M 0 50L 30 50M 62 14L 62 0 70 0 70 100 78 100 78 86M 70 50L 100 50
opto_electronics.led_1:|+M 30 30L 65 65 30 100Z|M 0 65L 30 65M 65 30L 65 100M 65 65L 100 65M 55 24L 70 4M 62 6L 70 4 69 14M 70 28L 85 8M 77 10L 85 8 84 18
opto_electronics.led_2:|+M 30 30L 65 65 30 100Z|M 0 65L 30 65M 65 30L 65 100M 65 65L 100 65M 55 24L 70 4M 62 6L 70 4 69 14M 70 28L 85 8M 77 10L 85 8 84 18
opto_electronics.7_segment_display:.|*M 32 14L 68 14 64 20 36 20Z|*M 32 50L 68 50 64 55 36 55Z|*M 32 90L 68 90 64 84 36 84Z|*M 28 18L 34 24 34 46 28 50Z|*M 72 18L 66 24 66 46 72 50Z|*M 28 54L 34 58 34 80 28 86Z|*M 72 54L 66 58 66 80 72 86Z
resistors.resistor_1:|+R 18 0 64 100|M 0 50L 18 50M 82 50L 100 50
resistors.resistor_2:|M 0 50L 18 50 23 0 34 100 45 0 56 100 67 0 78 100 82 50 100 50
resistors.variable_resistor_1:|+R 18 30 64 40|M 0 50L 18 50M 82 50L 100 50M 25 100L 75 0M 64 6L 75 0 76 18
resistors.potentiometer_1:|+R 18 50 64 50|M 0 75L 18 75M 82 75L 100 75M 50 0L 50 50M 45 34L 50 50 55 34
resistors.potentiometer_2:|M 0 75L 18 75 23 50 34 100 45 50 56 100 67 50 78 100 82 75 100 75M 50 0L 50 46M 45 32L 50 46 55 32
capacitors.capacitor_1:|M 0 50L 45 50M 45 0L 45 100M 55 0L 55 100M 55 50L 100 50
capacitors.capacitor_2:|M 0 50L 45 50M 45 0L 45 100M 62 0C 52 30 52 70 62 100M 55 50L 100 50
capacitors.capacitor_3:|M 0 50L 45 50M 45 0L 45 100M 62 0C 52 30 52 70 62 100M 55 50L 100 50M 28 14L 38 14M 33 5L 33 23
capacitors.capacitor_4:|M 0 50L 44 50M 56 50L 100 50|+R 40 0 6 100|*R 54 0 6 100
inductors.inductor_3:|M 0 50L 20 50${COIL}L 100 50
inductors.inductor_5:|M 0 50L 20 50${COIL}L 100 50
inductors.transformer_1:|M 0 10L 34 10C 48 10 48 30 34 30C 48 30 48 50 34 50C 48 50 48 70 34 70C 48 70 48 90 34 90L 0 90M 100 10L 66 10C 52 10 52 30 66 30C 52 30 52 50 66 50C 52 50 52 70 66 70C 52 70 52 90 66 90L 100 90
transistors.pnp_transistor_1:|+O 58 50 42 42|M 0 50L 45 50M 45 25L 45 75M 45 40L 70 20 70 0M 45 60L 70 80 70 100|*M 47 62L 58 62 52 74Z
transistors.npn_transistor_1:|+O 58 50 42 42|M 0 50L 45 50M 45 25L 45 75M 45 40L 70 20 70 0M 45 60L 70 80 70 100|*M 70 80L 59 79 65 68Z
signal_sources.protective_earth:|M 50 0L 50 50M 0 50L 100 50M 18 75L 82 75M 36 100L 64 100
signal_sources.signal_ground:|M 50 0L 50 45|+M 0 45L 100 45 50 100Z
signal_sources.chassis_ground:|M 50 0L 50 50M 0 100L 20 50 100 50 80 100M 60 50L 40 100
signal_sources.ac_source:O 50 50 50 50|M 20 50C 32 18 40 18 50 50C 60 82 68 82 80 50
signal_sources.dc_source_1:O 50 50 50 50|M 35 28L 65 28M 50 14L 50 42M 35 74L 65 74
signal_sources.current_source:O 50 50 50 50|M 50 82L 50 18M 40 34L 50 18 60 34
miscellaneous.monocell_battery:|M 0 50L 45 50M 45 0L 45 100M 55 25L 55 75M 55 50L 100 50
miscellaneous.multicell_battery:|M 0 50L 30 50M 30 0L 30 100M 40 25L 40 75M 50 0L 50 100M 60 25L 60 75M 60 50L 100 50
miscellaneous.fuse_1:|+R 15 0 70 100|M 0 50L 100 50
miscellaneous.fuse_2:|+R 15 0 70 100|M 0 50L 15 50M 85 50L 100 50M 27 0L 27 100M 73 0L 73 100
miscellaneous.light_bulb:O 50 50 50 50|M 15 15L 85 85M 85 15L 15 85
electro-mechanical.simple_switch:|M 0 80L 25 80M 30 72L 72 10M 75 80L 100 80|+O 29 80 4 10|+O 71 80 4 10
electro-mechanical.push_switch_no:|M 0 80L 25 80M 75 80L 100 80M 18 40L 82 40M 50 40L 50 0M 36 0L 64 0|+O 29 80 4 12|+O 71 80 4 12
electro-mechanical.push_switch_nc:|M 0 60L 25 60M 75 60L 100 60M 18 82L 82 82M 50 82L 50 0M 36 0L 64 0|+O 29 60 4 12|+O 71 60 4 12
electro-mechanical.relay_contact_no:|M 0 50L 38 50M 38 0L 38 100M 62 0L 62 100M 62 50L 100 50
electro-mechanical.relay_contact_nc:|M 0 50L 38 50M 38 0L 38 100M 62 0L 62 100M 62 50L 100 50M 25 100L 75 0
electro-mechanical.relay_coil:|+R 20 0 60 100|M 0 50L 20 50M 80 50L 100 50
plc_ladder.contact:|M 0 50L 38 50M 38 0L 38 100M 62 0L 62 100M 62 50L 100 50
plc_ladder.not_contact:|M 0 50L 38 50M 38 0L 38 100M 62 0L 62 100M 62 50L 100 50M 25 100L 75 0
plc_ladder.output_1:|M 0 50L 26 50M 74 50L 100 50M 38 0C 22 25 22 75 38 100M 62 0C 78 25 78 75 62 100
plc_ladder.output_2:|+O 50 50 25 50|M 0 50L 25 50M 75 50L 100 50
abstract.dac:M 0 0L 70 0 100 50 70 100 0 100Z
abstract.adc:M 30 0L 100 0 100 100 30 100 0 50Z
abstract.amplifier:M 0 0L 100 50 0 100Z
abstract.operational_amp_1:|+M 14 0L 86 50 14 100Z|M 0 25L 14 25M 0 75L 14 75M 86 50L 100 50M 19 25L 29 25M 19 75L 29 75M 24 68L 24 82
instruments.ampermeter:|+O 50 50 34 50|M 0 50L 16 50M 84 50L 100 50M 38 74L 50 24 62 74M 42 58L 58 58
instruments.voltmeter:|+O 50 50 34 50|M 0 50L 16 50M 84 50L 100 50M 38 26L 50 76 62 26
`,
  ),
];
