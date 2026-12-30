/** Everything that the buttons and the keys can do, each with something by chance to do it to. */
import { LAYOUTS } from '../src/editor/layouts';
import { withFloats, withGrid } from '../src/editor/stacks';
import { MOTION_AGAIN, MOTION_KINDS, MOTION_WAYS } from '../src/motion';
import { ORDERS } from '../src/ordering';
import { COMBINES } from '../src/shapes/knots';
import { TONE_WAYS } from '../src/tone';
import { DATA_DOINGS } from './anyDataTable';
import { by, idIn, isYes, point, roomy, type Doing } from './chances';
import type { Told } from './toldEditor';

export type { Chance } from './chances';

const FORMS = [
  'rectangle',
  'ellipse',
  'rhombus',
  'text',
  'swimlane',
  'cylinder',
  'umlActor',
  'frame',
  'table',
  'note',
  'cloud',
  'document',
] as const;
const AXES = ['row', 'column'] as const;
const TEXTS = [
  'graph TD\n  a --> b --> c\n  subgraph g\n    b\n  end',
  'sequenceDiagram\n  A->>B: hi\n  B-->>A: yes',
  'erDiagram\n  A ||--o{ B : has',
  'CREATE TABLE a (id int PRIMARY KEY, b_id int REFERENCES b); CREATE TABLE b (x int, y int, PRIMARY KEY (x, y))',
] as const;
const choose: Doing = ({ editor, things }, { pick, number }) => {
  const ids = things().flatMap(({ kind, id }) => (kind === 'layer' ? [] : [id]));
  editor.select(
    [...new Set(Array.from({ length: number(1, 3) }, () => pick(ids) ?? ''))].filter(Boolean),
  );
};

export const DOINGS: Readonly<Record<string, Doing>> = {
  // Most of the others need something that is chosen
  choose,
  chooseMore: choose,
  chooseAgain: choose,
  selectAll: ({ commands }) => commands.selectAll(),
  selectOthers: ({ commands }) => commands.selectOthers(),
  makeLegible: ({ commands }) => commands.makeLegible(),
  step: ({ commands }, chance) => commands.step(by(chance)),
  add: (told, chance) => roomy(told) && told.commands.add(chance.pick(FORMS) ?? '', point(chance)),
  addToMiddle: (told, { pick }) => roomy(told) && told.commands.addToMiddle(pick(FORMS) ?? ''),
  duplicate: (told) => roomy(told) && told.commands.duplicate(),
  paste: async (told, chance) => {
    const copied = told.commands.copied();
    if (copied !== undefined && roomy(told))
      await told.commands.paste(copied, isYes(chance) ? point(chance) : undefined);
  },
  remove: ({ commands }) => commands.remove(),
  nudge: ({ commands }, { number }) => commands.nudge({ x: number(-2, 2) * 10, y: number(-9, 9) }),
  arrange: ({ commands }, { pick }) =>
    commands.arrange(pick(['front', 'back', 'forward', 'backward'] as const) ?? 'front'),
  chooseHome: ({ commands }) => commands.chooseHome(),
  foresee: ({ commands }, { pick }) => commands.foresee(pick([undefined, ...LAYOUTS])),
  orderInside: ({ commands }, { pick }) =>
    commands.orderInside(pick([undefined, ...ORDERS.map((name) => ({ by: name }))])),
  layOut: ({ commands }, { pick }) => commands.layOut(pick(LAYOUTS) ?? 'down'),
  align: ({ commands }, { pick }) =>
    commands.align(pick(['left', 'center', 'right', 'top', 'middle', 'bottom'] as const) ?? 'left'),
  spread: ({ commands }, { pick }) => commands.spread(pick(['x', 'y'] as const) ?? 'x'),
  sameSize: ({ commands }, { pick }) => commands.sameSize(pick(['x', 'y'] as const) ?? 'x'),
  swapPlaces: ({ commands }) => commands.swapPlaces(),
  putNumbers: ({ commands }, chance) => commands.putNumbers(isYes(chance)),
  group: ({ commands }) => commands.group(),
  ungroup: ({ commands }) => commands.ungroup(),
  lock: ({ commands }) => commands.lock(),
  unlockAll: ({ commands }) => commands.unlockAll(),
  turnAround: ({ commands }) => commands.turnAround(),
  straighten: ({ commands }) => commands.straighten(),
  addCorner: ({ commands }) => commands.addCorner(),
  putCorner: ({ commands }, chance) =>
    commands.putCorner(chance.number(0, 2), isYes(chance) ? point(chance) : undefined),
  combine: ({ commands }, { pick }) => commands.combine(pick(COMBINES) ?? 'unite'),
  makeComponent: ({ commands }) => commands.makeComponent(),
  resetCopy: ({ commands }) => commands.resetCopy(),
  detach: ({ commands }) => commands.detach(),
  showComponent: ({ commands }) => commands.showComponent(),
  addVariant: ({ commands }) => commands.addVariant('Kind', 'One'),
  switchTrait: ({ commands }, { pick }) => {
    if (commands.variants() !== undefined) commands.switchTrait(0, pick(['One', 'Two']) ?? 'One');
  },
  nameVariant: ({ commands }) => commands.nameVariant('Three'),
  addTrait: ({ commands }) => commands.addTrait('Size', 'small'),
  removeTrait: ({ commands }) => commands.removeTrait(0),
  describeComponent: ({ commands }, { pick }) =>
    commands.describeComponent({ name: pick(['', 'Button']) ?? '', note: pick(['', 'To press']) }),
  askFor: ({ commands }, { pick }) => {
    const kind = pick(commands.asks()?.kinds ?? []);
    if (kind !== undefined) commands.askFor({ [kind]: pick(['Label', undefined]) });
  },
  askForSlot: ({ commands }, chance) => {
    if (commands.asks()?.canBeSlot === true) commands.askFor({ slot: isYes(chance) });
  },
  answer: ({ commands }, chance) => {
    const question = chance.pick(commands.questions());
    if (question?.kind === 'words') commands.sayInCopy(question.ids, 'Said');
    if (question?.kind === 'shown') commands.showInCopy(question.ids, isYes(chance));
    if (question?.kind === 'swap')
      commands.swapInCopy(question.ids, chance.pick(question.all)?.id ?? '');
  },
  mask: ({ commands }) => commands.mask(),
  unmask: ({ commands }) => commands.unmask(),
  fold: ({ commands }, chance) => commands.fold(isYes(chance)),
  putInto: ({ commands }, { pick }) =>
    commands.putInto(pick([undefined, ...commands.homes().all.map(({ id }) => id)])),
  continue: (told, { pick }) =>
    roomy(told) && told.commands.continue(pick(['n', 'e', 's', 'w'] as const) ?? 'e'),
  reform: ({ commands }, { pick }) => commands.reform(pick(FORMS) ?? ''),
  writeOnLine: ({ commands, lines }, { pick }) =>
    commands.writeOnLine(
      pick(lines())?.id ?? '',
      pick(['start', 'middle', 'end'] as const) ?? 'middle',
    ),
  divideForms: (told) => (roomy(told) ? told.commands.divideForms() : undefined),
  remake: ({ commands }, { pick }) => commands.remake(pick(COMBINES) ?? 'unite'),
  showPieces: ({ commands }) => commands.showPieces(),
  choosePiece: ({ commands }, { number }) => commands.choosePiece(number(0, 2)),
  movePiece: ({ commands }, chance) => commands.movePiece(point(chance)),
  removePiece: ({ commands }) => commands.removePiece(),
  takeApart: ({ commands }) => commands.takeApart(),
  shape: ({ commands }) => commands.shape(),
  endShaping: ({ commands }) => commands.endShaping(),
  putKnot: ({ commands }, chance) => commands.putKnot(chance.number(0, 4), point(chance)),
  chooseKnots: ({ commands }, { number }) => commands.chooseKnots([number(0, 2), number(3, 6)]),
  moveKnots: ({ commands }, chance) => commands.moveKnots(point(chance)),
  removeChosenKnots: ({ commands }) => commands.removeKnots(),
  cutAt: ({ commands }, { number }) => commands.cutAt(number(0, 4)),
  joinWays: ({ commands }) => commands.joinWays(),
  formLine: ({ commands }) => commands.formLine(),
  grow: ({ commands }, { number }) => commands.grow(number(-12, 12)),
  simplify: ({ commands }) => commands.simplify(),
  turnKnot: ({ commands }, { number }) => commands.turnKnot(number(0, 4)),
  divide: ({ commands }, { number }) => commands.divide(number(0, 4)),
  removeKnots: ({ commands }, { number }) => commands.removeKnots([number(0, 4)]),
  closeWay: ({ commands }, chance) => commands.closeWay(isYes(chance)),
  copyLook: ({ commands }) => commands.copyLook(),
  pasteLook: ({ commands }) => commands.pasteLook(),
  setStyleText: ({ commands }, { pick }) =>
    commands.setStyleText(
      pick([
        '',
        'rounded=1;fillColor=#ff0000;',
        'shape=ellipse;strokeWidth=4;',
        'dashed=1;foo=bar;',
        'rotation=45;',
      ]) ?? '',
    ),
  selectKind: ({ commands }, { pick }) =>
    commands.selectKind(pick(['shape', 'line'] as const) ?? 'shape'),
  flip: ({ commands }, { pick }) => commands.flip(pick(['x', 'y'] as const) ?? 'x'),
  chooseEntry: (told, chance) => told.commands.chooseEntry(idIn(told, chance), isYes(chance)),
  putEntry: (told, chance) =>
    told.commands.putEntry(
      idIn(told, chance),
      chance.pick([{ hidden: true }, { hidden: false }, { locked: true }, { locked: false }]) ?? {},
    ),
  nameEntry: (told, chance) =>
    told.commands.nameEntry(idIn(told, chance), chance.pick(['', 'A', 'B <b>']) ?? ''),
  moveEntry: (told, chance) =>
    told.commands.moveEntry(idIn(told, chance), {
      id: idIn(told, chance),
      where: chance.pick(['before', 'after', 'inside'] as const) ?? 'inside',
    }),
  stepEntry: (told, chance) => told.commands.stepEntry(idIn(told, chance), by(chance)),
  duplicatePage: ({ editor, commands }) =>
    editor.diagram().pages.length < 4 && commands.duplicatePage('Again'),
  movePage: ({ commands }, chance) => commands.movePage(by(chance)),
  putInFolder: ({ commands }, { pick }) => commands.putInFolder(pick(['A', 'B', undefined])),
  renameFolder: ({ commands }, { pick }) =>
    commands.renameFolder(pick(['A', 'B']) ?? 'A', pick(['A', 'B', undefined])),
  sortPages: ({ commands }) => commands.sortPages(),
  addPage: ({ editor }) => editor.diagram().pages.length < 4 && editor.addPage('Next'),
  removePage: ({ editor }, { pick }) => editor.removePage(pick(editor.diagram().pages)?.id ?? ''),
  showPage: ({ editor }, { pick }) => editor.showPage(pick(editor.diagram().pages)?.id ?? ''),
  addPort: ({ commands }, chance) => commands.addPort(point(chance)),
  resetPorts: ({ commands }) => commands.resetPorts(),
  replaceAll: ({ commands }, { pick }) =>
    commands.replaceAll(pick(['a', 'e', 'Text']) ?? 'a', pick(['', 'x', '<b>']) ?? ''),
  fitText: ({ commands }) => commands.fitText(),
  stack: ({ commands }) => commands.stack(),
  section: ({ commands }) => commands.section('Part'),
  ...DATA_DOINGS,
  moveLike: ({ commands }, { pick }) => commands.moveLike(pick([...MOTION_KINDS, undefined])),
  setMotion: ({ commands }, { pick, number }) =>
    commands.setMotion(pick(MOTION_WAYS) ?? 'x', number(-20, 60) / 10),
  showTime: ({ commands }, { pick }) => commands.showTime(pick([0, 300, 1000, 2500, undefined])),
  recordMotions: ({ commands }, chance) => commands.recordMotions(isYes(chance)),
  lengthenMotion: ({ commands }, { number }) => commands.lengthenMotion(number(1, 40) * 100),
  repeatMotion: ({ commands }, { pick }) =>
    commands.repeatMotion(pick([...MOTION_AGAIN, undefined])),
  tonePicture: ({ commands }, { pick, number }) =>
    commands.tonePicture(pick([{ [pick(TONE_WAYS) ?? 'light']: number(-15, 15) / 10 }, undefined])),
  blend: ({ commands }, chance) =>
    isYes(chance) ? commands.blend(chance.number(0, 2)) : commands.endBlending(),
  setStandard: ({ commands }) => commands.setStandard(),
  clearStandard: ({ commands }) => commands.clearStandard(),
  addColorStyle: ({ commands }, { pick }) =>
    commands.addColorStyle('Main', pick(['#ff0000', '#00ff00']) ?? '#ff0000'),
  addLengthStyle: ({ commands }, { number }) => commands.addLengthStyle('Gap', number(0, 40)),
  makeStyle: ({ commands }, { pick }) =>
    commands.makeStyle(
      pick(['fill', 'stroke', 'text', 'words', 'shown'] as const) ?? 'fill',
      'Own',
    ),
  applyStyle: ({ commands }, { pick }) =>
    commands.applyStyle(
      pick(['fill', 'stroke'] as const) ?? 'fill',
      pick([undefined, ...commands.styles().colors.map(({ id }) => id)]),
    ),
  changeColorStyle: ({ commands }, { pick }) =>
    commands.changeColorStyle(pick(commands.styles().colors)?.id ?? '', { color: '#0000ff' }),
  removeStyle: ({ commands }, { pick }) =>
    commands.removeStyle(pick(commands.styles().colors)?.id ?? ''),
  changeWordStyle: ({ commands }, { pick }) =>
    commands.changeWordStyle(pick(commands.styles().words ?? [])?.id ?? '', {
      words: pick(TEXTS) ?? '',
    }),
  changeSwitchStyle: ({ commands }, chance) =>
    commands.changeSwitchStyle(chance.pick(commands.styles().switches ?? [])?.id ?? '', {
      on: isYes(chance),
    }),
  addMode: ({ commands }) => commands.addMode('Night'),
  removeMode: ({ commands }, { pick }) =>
    commands.removeMode(pick(commands.styles().modes ?? [])?.id ?? ''),
  showMode: ({ commands }, { pick }) =>
    commands.showMode(pick([undefined, ...(commands.styles().modes ?? [])])?.id),
  giveMode: ({ commands }, { pick }) =>
    commands.giveMode(pick([undefined, ...(commands.styles().modes ?? [])])?.id),
  grid: ({ editor }, { pick, number }) =>
    editor.edit((page) => withGrid(page, editor.selection(), pick([undefined, number(1, 4)]))),
  float: ({ editor }, chance) =>
    editor.edit((page) => withFloats(page, editor.selection(), isYes(chance))),
  addLine: ({ commands }, chance) =>
    commands.table() !== undefined && commands.addLine(chance.pick(AXES) ?? 'row', isYes(chance)),
  removeLines: ({ commands }, { pick }) => commands.removeLines(pick(AXES) ?? 'row'),
  moveLines: ({ commands }, chance) => commands.moveLines(chance.pick(AXES) ?? 'row', by(chance)),
  resizeTable: ({ commands }, { pick, number }) =>
    commands.resizeTable(pick(AXES) ?? 'row', number(1, 5)),
  mergeCells: ({ commands }) => commands.mergeCells(),
  splitCells: ({ commands }) => commands.splitCells(),
  selectLines: ({ commands }, { pick }) => commands.selectLines(pick(AXES) ?? 'row'),
  selectTable: ({ commands }) => commands.selectTable(),
  fillCells: ({ commands }) => commands.fillCells('a\tb\nc\td'),
  stepInTable: ({ commands }, chance) => commands.stepInTable({ x: by(chance), y: 0 }),
  putTag: ({ commands }, chance) => commands.putTag('one', isYes(chance)),
  chooseTag: ({ commands }) => commands.chooseTag('one'),
  hideTag: ({ commands }, chance) => commands.hideTag('one', isYes(chance)),
  tell: (told, { pick }) => roomy(told) && told.commands.tell(pick(TEXTS) ?? TEXTS[0]),
  retell: ({ commands }) => {
    const text = commands.told()?.told?.text;
    if (text?.startsWith('graph') === true) commands.retell(`${text}\n  q --> r`);
  },
  markReady: ({ commands }, chance) => commands.markReady(isYes(chance)),
  writeNote: ({ commands }, { pick }) =>
    commands.writeNote(
      pick([{ text: 'a;b=%\n#fff' }, { text: '' }, { tells: ['size', 'text'] }]) ?? {},
    ),
  keepMeasure: ({ commands }, chance) => commands.keepMeasure(isYes(chance)),
  compareWith: ({ editor, commands }) => commands.compareWith(editor.diagram()),
  takeBack: ({ commands }, { pick }) => {
    const change = pick((commands.changes() ?? []).filter((one) => commands.canTakeBack(one)));
    if (change !== undefined) commands.takeBack(change);
  },
  showNotes: ({ commands }, chance) => commands.showNotes(isYes(chance)),
  undo: ({ editor }) => editor.undo(),
  redo: ({ editor }) => editor.redo(),
};

/** What the panels ask after each edit. */
export function askAll({ commands }: Told): void {
  commands.problems();
  commands.chosenStep();
  commands.copied();
  commands.read();
  commands.changes();
  commands.isMeasured();
  commands.notedMarks(() => true);
  commands.table();
  commands.variants();
  commands.component();
  commands.asks();
  commands.questions();
  commands.homes();
  commands.styles();
  commands.usedColors();
  commands.contents();
  commands.componentNames();
  commands.kits();
  commands.tags();
  commands.order();
  commands.styleText();
}
