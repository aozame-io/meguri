/** What the editor says about the pen and the points of a form, in each language. */
export type WayWords = {
  /** The tool. */
  pen: string;
  /** The tool that draws the way the pointer goes. */
  freehand: string;
  /** The menu of the tools beside it, each with what it does. */
  handTools: string;
  eraser: string;
  eraserWidth: string;
  lasso: string;
  bucket: string;
  bucketColor: string;
  bucketHow: string;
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
  removePoints: string;
  /** Said when several are chosen. */
  manyPoints: (count: number) => string;
  /** Opens the way at the chosen point, or makes two of it. */
  cutHere: string;
  /** Makes one way of several open ones. */
  joinEnds: string;
  fewerPoints: string;
  /** Said when none can go. */
  noFewer: string;
  /** Makes a filled form of the line around a shape. */
  lineToForm: string;
  lettersToForm: string;
  noLetterForm: string;
  /** Before the number by which a form becomes larger or smaller on every side. */
  growForm: string;
  growBy: string;
  shrinkBy: string;
};

export const WAY_WORDS: Readonly<Record<'en' | 'ja' | 'zh', WayWords>> = {
  en: {
    pen: 'Pen',
    freehand: 'Freehand',
    handTools: 'More to draw with',
    eraser: 'Eraser',
    eraserWidth: 'Width of the eraser',
    lasso: 'Lasso (choose by drawing around)',
    bucket: 'Bucket',
    bucketColor: 'Color to fill with',
    bucketHow: 'Press a place that lines go all the way around.',
    drawnForm: 'Drawn shape',
    points: 'Points of the shape',
    editPoints: 'Edit points',
    closedWay: 'Closed',
    point: (at) => `Point ${String(at)}`,
    roundPoint: 'Round',
    addPoint: 'Add a point after it',
    removePoint: 'Remove the point',
    removePoints: 'Remove the points',
    manyPoints: (count) => `${String(count)} points`,
    cutHere: 'Cut here',
    joinEnds: 'Join the ends',
    fewerPoints: 'Fewer points',
    noFewer: 'It needs all of its points to look like this.',
    lineToForm: 'Make the line a shape',
    lettersToForm: 'Make the letters a shape',
    noLetterForm: 'This browser could not draw the letters.',
    growForm: 'On every side',
    growBy: 'Grow',
    shrinkBy: 'Shrink',
  },
  ja: {
    pen: 'ペン',
    freehand: 'フリーハンド',
    handTools: 'ほかの描く道具',
    eraser: '消しゴム',
    eraserWidth: '消しゴムの幅',
    lasso: '投げ縄（囲んで選ぶ）',
    bucket: '面を塗る',
    bucketColor: '塗る色',
    bucketHow: '線で囲まれた所を押すと塗れます。',
    drawnForm: 'ペンで描いた図形',
    points: '図形の点',
    editPoints: '点を編集',
    closedWay: '閉じる',
    point: (at) => `点 ${String(at)}`,
    roundPoint: 'なめらかにする',
    addPoint: '次に点を足す',
    removePoint: '点を消す',
    removePoints: 'これらの点を消す',
    manyPoints: (count) => `点 ${String(count)} 個`,
    cutHere: 'ここで切る',
    joinEnds: '端をつなぐ',
    fewerPoints: '点を減らす',
    noFewer: 'この形には、いまの点が全部要ります。',
    lineToForm: '線を図形にする',
    lettersToForm: '文字を図形にする',
    noLetterForm: 'このブラウザーでは文字を図形にできませんでした。',
    growForm: '全部の辺を',
    growBy: '広げる',
    shrinkBy: '縮める',
  },
  zh: {
    pen: '钢笔',
    freehand: '自由绘制',
    handTools: '更多绘制工具',
    eraser: '橡皮擦',
    eraserWidth: '橡皮擦的宽度',
    lasso: '套索（圈选）',
    bucket: '填充区域',
    bucketColor: '填充颜色',
    bucketHow: '点按被线围起来的区域即可填充。',
    drawnForm: '用钢笔绘制的图形',
    points: '图形的点',
    editPoints: '编辑点',
    closedWay: '闭合',
    point: (at) => `点 ${String(at)}`,
    roundPoint: '平滑',
    addPoint: '在其后添加点',
    removePoint: '删除点',
    removePoints: '删除这些点',
    manyPoints: (count) => `${String(count)} 个点`,
    cutHere: '在此处剪断',
    joinEnds: '连接端点',
    fewerPoints: '减少点',
    noFewer: '这个形状需要现有的所有点。',
    lineToForm: '将线条转为图形',
    lettersToForm: '将文字转为图形',
    noLetterForm: '此浏览器无法将文字转为图形。',
    growForm: '每一边',
    growBy: '扩大',
    shrinkBy: '缩小',
  },
};
