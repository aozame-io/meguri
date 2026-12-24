/** What the editor says about the pen and the points of a form, in each language. */
export type WayWords = {
  /** The tool. */
  pen: string;
  /** The tool that draws the way the pointer goes. */
  freehand: string;
  /** What a screen reader calls a form that was drawn with it. */
  drawnForm: string;
  points: string;
  editPoints: string;
  /** Whether the way goes back to its first point. */
  closedWay: string;
  point: (at: number) => string;
  /** Said of the chosen point: the way goes on there without a corner. */
  roundPoint: string;
  addPoint: string;
  removePoint: string;
};

export const WAY_WORDS: Readonly<Record<'en' | 'ja' | 'zh', WayWords>> = {
  en: {
    pen: 'Pen',
    freehand: 'Freehand',
    drawnForm: 'Drawn shape',
    points: 'Points of the shape',
    editPoints: 'Edit points',
    closedWay: 'Closed',
    point: (at) => `Point ${String(at)}`,
    roundPoint: 'Round',
    addPoint: 'Add a point after it',
    removePoint: 'Remove the point',
  },
  ja: {
    pen: 'ペン',
    freehand: 'フリーハンド',
    drawnForm: 'ペンで描いた図形',
    points: '図形の点',
    editPoints: '点を編集',
    closedWay: '閉じる',
    point: (at) => `点 ${String(at)}`,
    roundPoint: 'なめらかにする',
    addPoint: '次に点を足す',
    removePoint: '点を消す',
  },
  zh: {
    pen: '钢笔',
    freehand: '自由绘制',
    drawnForm: '用钢笔绘制的图形',
    points: '图形的点',
    editPoints: '编辑点',
    closedWay: '闭合',
    point: (at) => `点 ${String(at)}`,
    roundPoint: '平滑',
    addPoint: '在其后添加点',
    removePoint: '删除点',
  },
};
