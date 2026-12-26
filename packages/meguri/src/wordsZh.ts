import { ABOUT_WORDS } from './aboutWords';
import { ARROW_NAMES } from './arrowWords';
import { ASK_WORDS } from './askWords';
import { BORDER_WORDS } from './borderWords';
/** The words of the editor in Chinese (words.ts). */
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
import { SHAPE_NAMES, SHAPE_USES } from './shapeWordsZh';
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

export const zh: DiagramWords = {
  tools: '图表工具',
  select: '选择',
  hand: '移动视图',
  line: '画线',
  undo: '撤销',
  redo: '重做',
  remove: '删除',
  duplicate: '复制一份',
  arrange: '次序与组合',
  forward: '上移一层',
  backward: '下移一层',
  toFront: '置于顶层',
  toBack: '置于底层',
  group: '组合',
  ungroup: '取消组合',
  lock: '锁定',
  unlockAll: '全部解锁',
  lineUp: '对齐',
  ...INSPECT_WORDS.zh,
  ...KIT_WORDS.zh,
  ...BORDER_WORDS.zh,
  ...CAST_WORDS.zh,
  ...SEVERAL_WORDS.zh,
  ...GUIDE_WORDS.zh,
  ...EXPORT_WORDS.zh,
  ...PAINT_WORDS.zh,
  ...FORM_WORDS.zh,
  ...WAY_WORDS.zh,
  ...PICTURE_WORDS.zh,
  ...PICTURE_LOOK_WORDS.zh,
  ...PRINT_WORDS.zh,
  ...SHEET_WORDS.zh,
  ...LAYOUT_WORDS.zh,
  ...FIND_WORDS.zh,
  ...KIND_WORDS.zh,
  ...MENU_WORDS.zh,
  ...PRESENT_WORDS.zh,
  ...ABOUT_WORDS.zh,
  ...BPMN_WORDS.zh,
  ...CATALOG_WORDS.zh,
  ...COMBINE_WORDS.zh,
  ...CHART_WORDS.zh,
  ...EDGE_WORDS.zh,
  ...EFFECT_WORDS.zh,
  ...DOCUMENT_WORDS.zh,
  ...EXPLORE_WORDS.zh,
  ...RULE_WORDS.zh,
  ...SLIDE_WORDS.zh,
  ...STACK_WORDS.zh,
  ...STYLE_WORDS.zh,
  ...TABLE_WORDS.zh,
  ...TAG_WORDS.zh,
  ...TEXT_WORDS.zh,
  ...WORKFLOW_WORDS.zh,
  ...FROM_TEMPLATE_WORDS.zh,
  ...COMMENT_WORDS.zh,
  ...ASK_WORDS.zh,
  ...COMPONENT_WORDS.zh,
  ...OUTLINE_WORDS.zh,
  ...PLAY_WORDS.zh,
  ...FROM_TEXT_WORDS.zh,
  lineUps: {
    left: '左对齐',
    center: '水平居中',
    right: '右对齐',
    top: '顶部对齐',
    middle: '垂直居中',
    bottom: '底部对齐',
    'spread-x': '水平等间距',
    'spread-y': '垂直等间距',
    'size-x': '宽度相同',
    'size-y': '高度相同',
  },
  zoomIn: '放大',
  zoomOut: '缩小',
  fit: '显示全部',
  actualSize: '缩放到 100%',
  map: '全图',
  search: '查找文字',
  found: (at, count) => (count === 0 ? '未找到' : `第 ${at} 个，共 ${count} 个`),
  previous: '上一个',
  next: '下一个',
  closeSearch: '关闭查找',
  file: '文件',
  open: '打开…',
  save: '保存',
  downloads: {
    json: '下载 .megu',
    drawio: '下载 .drawio',
    mmd: '下载 Mermaid（.mmd）',
    md: '下载 Markdown（.md）',
    flow: '下载 .flow.json',
    png: '下载 PNG',
    svg: '下载 SVG',
    jpeg: '下载 JPEG',
    webp: '下载 WebP',
    gif: '下载 GIF',
    html: '下载包含所有页面的 HTML',
    'drawio.png': '下载可再编辑的 PNG（.drawio.png）',
    'drawio.svg': '下载可再编辑的 SVG（.drawio.svg）',
    exports: '下载全部导出图片',
    pptx: '下载 PowerPoint（.pptx）',
  },
  shapes: '形状',
  format: '格式',
  canvas: '图表',
  canvasHelp:
    '按 Enter 选择第一个形状，按 Tab 选择下一个。方向键移动形状，Enter 编辑文字，Alt+Shift+方向键添加相连的形状。',
  typing: '文字',
  newText: '文字',
  pages: '页面',
  addPage: '添加页面',
  renamePage: '页面名称',
  removePage: '删除此页面',
  pageName: (number) => `第 ${number} 页`,
  fill: '填充',
  stroke: '线条',
  strokeWidth: '线条粗细',
  dash: '线型',
  dashes: {
    solid: '实线',
    dashed: '虚线',
    dotted: '点线',
  },
  rounded: '圆角',
  shadow: '阴影',
  opacity: '不透明度',
  look: '外观',
  text: '文字',
  align: '水平位置',
  aligns: {
    left: '左',
    center: '中',
    right: '右',
  },
  valign: '垂直位置',
  valigns: {
    top: '上',
    middle: '中',
    bottom: '下',
  },
  place: '位置和大小',
  x: 'X',
  y: 'Y',
  width: '宽',
  height: '高',
  rotation: '角度',
  route: '线条走向',
  ...LINE_WORDS.zh,
  lineStart: '起点',
  lineEnd: '终点',
  way: '线的路径',
  corner: (number) => `拐角 ${number}`,
  addCorner: '添加拐角',
  removeCorner: (number) => `删除拐角 ${number}`,
  straighten: '恢复自动路径',
  turnAround: '反转方向',
  textAlong: '文字在线上的位置',
  textBeside: '文字与线的距离',
  page: '页面',
  grid: '网格',
  gridSize: '网格间距',
  formulas: '公式',
  whitePaper: '深色主题下也使用白纸',
  background: '背景颜色',
  container: '容器',
  isIn: '所在容器',
  noContainer: '无',
  containerName: (number) => `容器 ${String(number)}`,
  holds: '可放入图形',
  fold: '折叠',
  unfold: '展开',
  titleAt: '标题',
  titleSides: { top: '顶部', left: '左侧' },
  titleSize: '标题大小',
  body: '内部颜色',
  picture: '文件中的图片或视频',
  noFormulas: '无法加载公式，因此按原文显示。',
  noPicture: '这不是可以显示的图片或视频。',
  ownShapes: '我的图形',
  keepShape: '将所选内容保存为图形',
  ownShapeName: (number) => `图形 ${String(number)}`,
  removeShape: (name) => `从我的图形中删除“${name}”`,
  ownShapesMenu: '我的图形菜单',
  openLibrary: '打开图形库…',
  downloadLibrary: '下载为图形库',
  noOwnShapes: '在页面上选中内容后，可以保存到这里。',
  layers: '图层',
  layer: '图层',
  layerName: (number) => `图层 ${number}`,
  hideLayer: (name) => `隐藏${name}`,
  lockLayer: (name) => `锁定${name}`,
  addLayer: '添加图层',
  removeLayer: '删除选中的图层',
  layerUp: '图层上移一层',
  layerDown: '图层下移一层',
  name: '名称',
  swatches: '常用颜色',
  chosen: ({ name, text, at, count }) =>
    `${name}${text === '' ? '' : `“${text}”`}，第 ${at} 个，共 ${count} 个`,
  chosenMany: (count) => `已选择 ${count} 个`,
  nothingChosen: '未选择任何内容',
  connector: '线条',
  otherShape: '形状',
  shapeNames: SHAPE_NAMES,
  shapeUses: SHAPE_USES,
  shapeKinds: {
    general: '基本',
    screens: '页面',
    containers: '容器',
    flowchart: '流程图',
    uml: 'UML',
    bpmn: 'BPMN',
    network: '网络',
    cloud: '云',
    cluster: 'Kubernetes',
    arrows: '箭头',
    entities: '实体与联系（ER 图）',
    signs: '图形与符号',
  },
  findShape: '查找图形',
  noShape: '没有这个名称的图形。',
  colorNames: {
    white: '白色',
    lightGray: '浅灰',
    lightOrange: '浅橙',
    lightYellow: '浅黄',
    lightGreen: '浅绿',
    lightBlue: '浅蓝',
    lightPurple: '浅紫',
    lightRed: '浅红',
    black: '黑色',
    gray: '灰色',
    orange: '橙色',
    yellow: '黄色',
    green: '绿色',
    blue: '蓝色',
    purple: '紫色',
    red: '红色',
  },
  arrowNames: ARROW_NAMES.zh,
  tooOld:
    '这是旧格式（.vsd、.ppt）或带密码的文件，无法打开。请先在 Visio 中另存为 .vsdx，或在 PowerPoint 中另存为 .pptx。',
  notOpened: '无法打开此文件。文件已损坏，或不是图表文件。',
  tooNew: '此文件由更新版本的编辑器创建。请重新加载页面，或等待更新。',
  notInMermaid: '此页面上没有可用 Mermaid 表示的内容。',
  notMade: '无法生成图片。图表对此浏览器来说可能太大。',
};
