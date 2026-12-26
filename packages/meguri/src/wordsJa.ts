import { ABOUT_WORDS } from './aboutWords';
import { ARROW_NAMES } from './arrowWords';
import { ASK_WORDS } from './askWords';
import { BORDER_WORDS } from './borderWords';
/** The words of the editor in Japanese (words.ts). */
import { BPMN_WORDS } from './bpmnWords';
import { CAST_WORDS } from './castWords';
import { CATALOG_WORDS } from './catalogWords';
import { CHART_WORDS } from './chartWords';
import { COMBINE_WORDS } from './combineWords';
import { COMMENT_WORDS } from './commentWords';
import { COMPONENT_WORDS } from './componentWords';
import { DOCUMENT_WORDS } from './documentWords';
import { EDGE_WORDS } from './edgeWords';
import { EFFECT_WORDS } from './effectWords';
import { EXPLORE_WORDS } from './exploreWords';
import { EXPORT_WORDS } from './exportWords';
import { FIND_WORDS } from './findWords';
import { FORM_WORDS } from './formWords';
import { FROM_TEMPLATE_WORDS } from './fromTemplateWords';
import { FROM_TEXT_WORDS } from './fromTextWords';
import { GUIDE_WORDS } from './guideWords';
import { INSPECT_WORDS } from './inspectWords';
import { KIND_WORDS } from './kindWords';
import { KIT_WORDS } from './kitWords';
import { LAYOUT_WORDS } from './layoutWords';
import { LINE_WORDS } from './lineWords';
import { MENU_WORDS } from './menuWords';
import { OUTLINE_WORDS } from './outlineWords';
import { PAINT_WORDS } from './paintWords';
import { PICTURE_LOOK_WORDS } from './pictureLookWords';
import { PICTURE_WORDS } from './pictureWords';
import { PLAY_WORDS } from './playWords';
import { PRESENT_WORDS } from './presentWords';
import { PRINT_WORDS } from './printWords';
import { RULE_WORDS } from './ruleWords';
import { SEVERAL_WORDS } from './severalWords';
import { SHAPE_NAMES, SHAPE_USES } from './shapeWordsJa';
import { SHEET_WORDS } from './sheetWords';
import { SLIDE_WORDS } from './slideWords';
import { STACK_WORDS } from './stackWords';
import { STYLE_WORDS } from './styleWords';
import { TABLE_WORDS } from './tableWords';
import { TAG_WORDS } from './tagWords';
import { TEXT_WORDS } from './textWords';
import { WAY_WORDS } from './wayWords';
import type { DiagramWords } from './words';
import { WORKFLOW_WORDS } from './workflowWords';

export const ja: DiagramWords = {
  tools: '図の操作',
  select: '選択',
  hand: '表示位置を動かす',
  line: '線を引く',
  undo: '元に戻す',
  redo: 'やり直す',
  remove: '削除',
  duplicate: '複製',
  arrange: '順番とグループ',
  forward: '1 つ前へ',
  backward: '1 つ後ろへ',
  toFront: '最前面へ',
  toBack: '最背面へ',
  group: 'グループにする',
  ungroup: 'グループを解除',
  lock: 'ロック',
  unlockAll: 'すべてのロックを解除',
  lineUp: '整列',
  ...INSPECT_WORDS.ja,
  ...KIT_WORDS.ja,
  ...BORDER_WORDS.ja,
  ...CAST_WORDS.ja,
  ...SEVERAL_WORDS.ja,
  ...GUIDE_WORDS.ja,
  ...EXPORT_WORDS.ja,
  ...PAINT_WORDS.ja,
  ...FORM_WORDS.ja,
  ...WAY_WORDS.ja,
  ...PICTURE_WORDS.ja,
  ...PICTURE_LOOK_WORDS.ja,
  ...PRINT_WORDS.ja,
  ...SHEET_WORDS.ja,
  ...LAYOUT_WORDS.ja,
  ...FIND_WORDS.ja,
  ...KIND_WORDS.ja,
  ...MENU_WORDS.ja,
  ...PRESENT_WORDS.ja,
  ...ABOUT_WORDS.ja,
  ...BPMN_WORDS.ja,
  ...CATALOG_WORDS.ja,
  ...COMBINE_WORDS.ja,
  ...CHART_WORDS.ja,
  ...EDGE_WORDS.ja,
  ...EFFECT_WORDS.ja,
  ...DOCUMENT_WORDS.ja,
  ...EXPLORE_WORDS.ja,
  ...RULE_WORDS.ja,
  ...SLIDE_WORDS.ja,
  ...STACK_WORDS.ja,
  ...STYLE_WORDS.ja,
  ...TABLE_WORDS.ja,
  ...TAG_WORDS.ja,
  ...TEXT_WORDS.ja,
  ...WORKFLOW_WORDS.ja,
  ...FROM_TEMPLATE_WORDS.ja,
  ...COMMENT_WORDS.ja,
  ...ASK_WORDS.ja,
  ...COMPONENT_WORDS.ja,
  ...OUTLINE_WORDS.ja,
  ...PLAY_WORDS.ja,
  ...FROM_TEXT_WORDS.ja,
  lineUps: {
    left: '左端をそろえる',
    center: '左右の中央をそろえる',
    right: '右端をそろえる',
    top: '上端をそろえる',
    middle: '上下の中央をそろえる',
    bottom: '下端をそろえる',
    'spread-x': '左右の間隔を等しくする',
    'spread-y': '上下の間隔を等しくする',
    'size-x': '幅をそろえる',
    'size-y': '高さをそろえる',
  },
  zoomIn: '拡大',
  zoomOut: '縮小',
  fit: '全体を表示',
  actualSize: '100% で表示',
  map: '全体図',
  search: '文字を探す',
  found: (at, count) => (count === 0 ? '見つかりません' : `${count} 件中 ${at} 件目`),
  previous: '前へ',
  next: '次へ',
  closeSearch: '検索を閉じる',
  file: 'ファイル',
  open: '開く…',
  save: '保存',
  downloads: {
    json: '専用形式（.megu）でダウンロード',
    drawio: 'drawio 形式でダウンロード',
    mmd: 'Mermaid（.mmd）でダウンロード',
    md: 'Markdown（.md）でダウンロード',
    flow: '画面遷移図（.flow.json）でダウンロード',
    png: 'PNG でダウンロード',
    svg: 'SVG でダウンロード',
    jpeg: 'JPEG でダウンロード',
    webp: 'WebP でダウンロード',
    gif: 'GIF でダウンロード',
    html: '全ページの HTML でダウンロード',
    'drawio.png': 'あとで編集できる PNG（.drawio.png）',
    'drawio.svg': 'あとで編集できる SVG（.drawio.svg）',
    exports: '書き出しをまとめてダウンロード',
    pptx: 'PowerPoint（.pptx）',
  },
  shapes: '図形',
  format: '書式',
  canvas: '図',
  canvasHelp:
    'Enter で最初の図形、Tab で次の図形を選びます。矢印キーで動かし、Enter で文字を編集し、Alt+Shift+矢印キーでつながった図形を足します。',
  typing: '文字',
  newText: 'テキスト',
  pages: 'ページ',
  addPage: 'ページを追加',
  renamePage: 'ページの名前',
  removePage: 'このページを削除',
  pageName: (number) => `ページ ${number}`,
  fill: '塗り',
  stroke: '線',
  strokeWidth: '線の太さ',
  dash: '線の種類',
  dashes: {
    solid: '実線',
    dashed: '破線',
    dotted: '点線',
  },
  rounded: '角を丸くする',
  shadow: '影',
  opacity: '不透明度',
  look: '見た目',
  text: '文字',
  align: '横の位置',
  aligns: {
    left: '左',
    center: '中央',
    right: '右',
  },
  valign: '縦の位置',
  valigns: {
    top: '上',
    middle: '中央',
    bottom: '下',
  },
  place: '位置と大きさ',
  x: 'X',
  y: 'Y',
  width: '幅',
  height: '高さ',
  rotation: '角度',
  route: '線の通り方',
  ...LINE_WORDS.ja,
  lineStart: '始点',
  lineEnd: '終点',
  way: '線の通り道',
  corner: (number) => `角 ${number}`,
  addCorner: '角を追加',
  removeCorner: (number) => `角 ${number} を削除`,
  straighten: '通り道を自動に戻す',
  turnAround: '向きを逆にする',
  textAlong: '線の上での文字の位置',
  textBeside: '線から文字までの距離',
  page: 'ページ',
  grid: 'グリッド',
  gridSize: 'グリッドの間隔',
  formulas: '数式',
  whitePaper: 'ダークテーマでも紙を白くする',
  background: '背景の色',
  container: 'コンテナー',
  isIn: '入っている所',
  noContainer: 'なし',
  containerName: (number) => `コンテナー ${String(number)}`,
  holds: '図形を入れられる',
  fold: '折りたたむ',
  unfold: '開く',
  titleAt: '見出し',
  titleSides: { top: '上', left: '左' },
  titleSize: '見出しの大きさ',
  body: '中の色',
  picture: 'ファイルの画像か動画',
  noFormulas: '数式を読み込めなかったので、書いたままの文字で表示しています。',
  noPicture: '表示できる画像か動画ではありません。',
  ownShapes: 'マイ図形',
  keepShape: '選んだものを図形として登録',
  ownShapeName: (number) => `図形 ${String(number)}`,
  removeShape: (name) => `「${name}」をマイ図形から削除`,
  ownShapesMenu: 'マイ図形のメニュー',
  openLibrary: 'ライブラリを開く…',
  downloadLibrary: 'ライブラリとしてダウンロード',
  noOwnShapes: 'ページで選んだものを、ここに登録できます。',
  layers: 'レイヤー',
  layer: 'レイヤー',
  layerName: (number) => `レイヤー ${number}`,
  hideLayer: (name) => `${name}を隠す`,
  lockLayer: (name) => `${name}をロック`,
  addLayer: 'レイヤーを追加',
  removeLayer: '選んだレイヤーを削除',
  layerUp: 'レイヤーを 1 つ前へ',
  layerDown: 'レイヤーを 1 つ後ろへ',
  name: '名前',
  swatches: 'よく使う色',
  chosen: ({ name, text, at, count }) =>
    `${name}${text === '' ? '' : `「${text}」`}、${count} 個中 ${at} 番目`,
  chosenMany: (count) => `${count} 個を選択中`,
  nothingChosen: '何も選択していません',
  connector: '線',
  otherShape: '図形',
  shapeNames: SHAPE_NAMES,
  shapeUses: SHAPE_USES,
  shapeKinds: {
    general: '基本',
    screens: '画面',
    containers: 'コンテナー',
    flowchart: 'フローチャート',
    uml: 'UML',
    bpmn: 'BPMN',
    network: 'ネットワーク',
    cloud: 'クラウド',
    cluster: 'Kubernetes',
    arrows: '矢印',
    entities: '実体と関連（ER 図）',
    signs: '図形と記号',
  },
  findShape: '図形を探す',
  noShape: 'その名前の図形はありません。',
  colorNames: {
    white: '白',
    lightGray: '薄い灰色',
    lightOrange: '薄いオレンジ',
    lightYellow: '薄い黄色',
    lightGreen: '薄い緑',
    lightBlue: '薄い青',
    lightPurple: '薄い紫',
    lightRed: '薄い赤',
    black: '黒',
    gray: '灰色',
    orange: 'オレンジ',
    yellow: '黄色',
    green: '緑',
    blue: '青',
    purple: '紫',
    red: '赤',
  },
  arrowNames: ARROW_NAMES.ja,
  tooOld:
    '古い形式（.vsd、.ppt）か、パスワードの付いたファイルは開けません。Visio で .vsdx、PowerPoint で .pptx にして保存してから、開いてください。',
  notOpened: 'ファイルを開けませんでした。壊れているか、図のファイルではありません。',
  tooNew:
    'このファイルは、もっと新しい版のエディターで作られています。ページを読み込み直すか、更新を待ってください。',
  notInMermaid: 'このページには、Mermaid で書けるものがありません。',
  notMade: '画像を作れませんでした。このブラウザーには図が大きすぎるのかもしれません。',
};
