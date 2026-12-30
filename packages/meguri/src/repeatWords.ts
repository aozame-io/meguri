/** What the panel says about a shape that is drawn again and again, in each language. */
export type RepeatWords = {
  /** The title over the fields. */
  repeat: string;
  repeatWay: string;
  repeatWays: Readonly<Record<'once' | 'rows' | 'ring', string>>;
  repeatAcross: string;
  repeatDown: string;
  repeatGapX: string;
  repeatGapY: string;
  /** How far each is turned against the one before. */
  repeatTurn: string;
  /** How large each is, in percent of the one before. */
  repeatSize: string;
  repeatCount: string;
  repeatRadius: string;
  repeatUpright: string;
  /** Makes shapes of their own of all that is drawn. */
  endRepeat: string;
};

export const REPEAT_WORDS: Readonly<Record<'en' | 'ja' | 'zh', RepeatWords>> = {
  en: {
    repeat: 'Repeat',
    repeatWay: 'Drawn',
    repeatWays: { once: 'Once', rows: 'In rows', ring: 'In a ring' },
    repeatAcross: 'Beside each other',
    repeatDown: 'Below each other',
    repeatGapX: 'Room across',
    repeatGapY: 'Room down',
    repeatTurn: 'Turn of each',
    repeatSize: 'Size of each in %',
    repeatCount: 'How many in the ring',
    repeatRadius: 'Radius of the ring',
    repeatUpright: 'Keep them upright',
    endRepeat: 'Make a shape of each',
  },
  ja: {
    repeat: 'くり返し',
    repeatWay: '並べ方',
    repeatWays: { once: 'くり返さない', rows: 'まっすぐ並べる', ring: '輪に並べる' },
    repeatAcross: '横に並べる数',
    repeatDown: '縦に並べる数',
    repeatGapX: '横のすき間',
    repeatGapY: '縦のすき間',
    repeatTurn: '1 つごとの回転',
    repeatSize: '1 つごとの大きさ（%）',
    repeatCount: '輪に並べる数',
    repeatRadius: '輪の半径',
    repeatUpright: '向きを変えない',
    endRepeat: '1 つずつの図形にする',
  },
  zh: {
    repeat: '重复',
    repeatWay: '排列方式',
    repeatWays: { once: '不重复', rows: '直线排列', ring: '环形排列' },
    repeatAcross: '横向数量',
    repeatDown: '纵向数量',
    repeatGapX: '横向间隙',
    repeatGapY: '纵向间隙',
    repeatTurn: '每个的旋转',
    repeatSize: '每个的大小（%）',
    repeatCount: '环上的数量',
    repeatRadius: '环的半径',
    repeatUpright: '保持方向不变',
    endRepeat: '变成单独的图形',
  },
};
