/** What the search says when it puts other words in the place of those it has found, and what the one for actions says. */
/** The titles of the parts that have other names elsewhere. */
export const FOUND_PARTS = [
  'styles',
  'look',
  'paints',
  'effects',
  'border',
  'stack',
  'repeat',
  'tilt',
  'layoutGuides',
  'place',
  'sheets',
  'motion',
  'passage',
  'component',
  'asks',
  'container',
  'points',
] as const;
type FoundPart = (typeof FOUND_PARTS)[number];

export type FindWords = {
  /** The button that shows the field for the other words. */
  replaceMode: string;
  replaceBy: string;
  replaceOne: string;
  replaceEvery: string;
  /** How many texts were changed. */
  replaced: (count: number) => string;
  /** The window that finds a button or an item of a menu by its name. */
  actions: string;
  findAction: string;
  actionCount: (count: number) => string;
  /** What else could be found, said where nothing was. */
  actionNone: string;
  /** Other names for the parts of the format panel, for who knows them from another tool. */
  partFinds: Readonly<Record<FoundPart, string>>;
};

export const FIND_WORDS: Readonly<Record<'en' | 'ja' | 'zh', FindWords>> = {
  en: {
    replaceMode: 'Find and replace',
    replaceBy: 'Replace with',
    replaceOne: 'Replace',
    replaceEvery: 'Replace all',
    replaced: (count) => `${String(count)} changed`,
    actions: 'Actions',
    findAction: 'Find an action…',
    actionCount: (count) => (count === 1 ? '1 action' : `${String(count)} actions`),
    actionNone:
      '. Choose a shape or a line and show the format panel to find what can be set there too.',
    partFinds: {
      styles: 'variables tokens theme dark mode language switch',
      look: 'fill stroke color appearance',
      paints: 'gradient pattern background',
      effects: 'shadow blur blend',
      border: 'corner radius stroke',
      stack: 'auto layout flex grid gap padding',
      tilt: 'three dimensions rotate perspective depth transform space',
      repeat: 'copies array pattern radial linear grid',
      layoutGuides: 'columns rows grid',
      place: 'size resize width height frame preset paper',
      sheets: 'paper size print',
      motion: 'animation timeline keyframe',
      passage: 'prototype interaction transition condition variable trigger',
      component: 'variants instance',
      asks: 'component properties',
      container: 'frame clip scroll',
      points: 'path vector pen',
    },
  },
  ja: {
    replaceMode: '文字を置き換える',
    replaceBy: '置き換え後の文字',
    replaceOne: '置き換え',
    replaceEvery: 'すべて置き換え',
    replaced: (count) => `${String(count)} 件を変更`,
    actions: '操作',
    findAction: '操作を探す…',
    actionCount: (count) => `${String(count)} 件の操作`,
    actionNone: '。図形か線を選んで書式のパネルを出すと、そこで決められることも探せます。',
    partFinds: {
      styles: '変数 トークン テーマ ダークモード 言語 切り替え',
      look: '塗り 枠線 色 外観',
      paints: 'グラデーション 模様 背景',
      effects: '影 シャドウ ぼかし ブレンド エフェクト',
      border: '角丸 枠線 ストローク',
      stack: 'オートレイアウト フレックス グリッド 間隔 余白',
      tilt: '3D 遠近 奥行き 回転 傾ける パース',
      repeat: '複製 コピー 配列 円 並べる',
      layoutGuides: '列 行 グリッド カラム',
      place: 'サイズ 幅 高さ フレーム 用紙',
      sheets: '紙 サイズ 印刷',
      motion: 'アニメーション タイムライン キーフレーム',
      passage: 'プロトタイプ 試作 画面遷移 インタラクション 条件 変数 きっかけ',
      component: 'コンポーネント バリアント インスタンス',
      asks: 'コンポーネント プロパティ 部品の項目',
      container: 'フレーム はみ出し スクロール 切り抜き',
      points: 'パス ベクター アンカー',
    },
  },
  zh: {
    replaceMode: '查找和替换',
    replaceBy: '替换为',
    replaceOne: '替换',
    replaceEvery: '全部替换',
    replaced: (count) => `已更改 ${String(count)} 处`,
    actions: '操作',
    findAction: '查找操作…',
    actionCount: (count) => `${String(count)} 项操作`,
    actionNone: '。选中形状或线条并显示格式面板后，也能查找其中的设置。',
    partFinds: {
      styles: '变量 令牌 主题 深色模式 语言 切换',
      look: '填充 描边 颜色 外观',
      paints: '渐变 图案 背景',
      effects: '阴影 模糊 混合模式 特效',
      border: '圆角 边框 描边',
      stack: '自动布局 弹性 网格 间距 边距',
      tilt: '3D 透视 深度 旋转 倾斜',
      repeat: '复制 阵列 环形',
      layoutGuides: '列 行 网格 栅格',
      place: '尺寸 宽度 高度 画框 纸张',
      sheets: '纸张 尺寸 打印',
      motion: '动画 时间轴 关键帧',
      passage: '原型 交互 页面跳转 条件 变量 触发',
      component: '组件 变体 实例',
      asks: '组件 属性',
      container: '画框 溢出 滚动 裁剪',
      points: '路径 矢量 锚点',
    },
  },
};
