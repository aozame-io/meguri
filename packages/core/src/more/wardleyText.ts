/** The words of Wardley maps: `component Tea [0.63, 0.81] (buy)`. */
const TEXT = String.raw`"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'`;
const NAME = String.raw`${TEXT}|[A-Za-z_][\w()& \t-]*?`;
const NUMBER = String.raw`\d+(?:\.\d+)?`;
const AT = String.raw`\[\s*(?:(?<seen>${NUMBER})\s*,\s*)?(?<far>${NUMBER})\s*\]`;
const BOTH = String.raw`\[\s*(?<seen>${NUMBER})\s*,\s*(?<far>${NUMBER})\s*\]`;

export const PART = new RegExp(
  String.raw`^(?<word>component|anchor)\s+(?<name>${NAME})\s*${AT}(?:\s*label\s*\[\s*(?<dx>-?\s*\d+)\s*,\s*(?<dy>-?\s*\d+)\s*\])?(?:\s*\(\s*(?<how>build|buy|outsource|market)\s*\))?(?:\s*(?<heavy>inertia|\(\s*inertia\s*\)))?$`,
  'du',
);
export const PIPELINE = new RegExp(String.raw`^pipeline\s+(?<name>${NAME})\s*\{$`, 'du');
export const EVOLVE = new RegExp(String.raw`^evolve\s+(?<name>${NAME})\s+(?<far>${NUMBER})$`, 'du');
/** Notes, and what makes all of it faster or slower. */
export const FORCE = new RegExp(
  String.raw`^(?<word>note|accelerator|deaccelerator)\s+(?<name>${NAME})\s*${BOTH}$`,
  'du',
);
export const ANNOTATION = new RegExp(
  String.raw`^annotation\s+(?<number>\d+)\s*,\s*${BOTH}\s*(?<label>${TEXT})$`,
  'du',
);
export const LINK = new RegExp(
  String.raw`^(?<from>${NAME})\s*(?<out>\+<>|\+>|\+<)?\s*(?<arrow>-->|-\.->|->|>|\+'[^']*'(?:<>|<|>)|(?<=[<>"'])\s*(?=["'\w]))\s*(?<to>${NAME})\s*(?<into>\+<>|\+>|\+<)?\s*(?<label>;.*)?$`,
  'du',
);
export const EVOLUTION = /^evolution\s+[^>]+->/u;
export const STAGE = new RegExp(
  String.raw`^(?<name>${TEXT}|[^"@/]+?)\s*(?:@\s*(?<end>${NUMBER}))?\s*(?:/\s*(?<other>${TEXT}|[^"@/]+?))?$`,
  'u',
);
/** Where the words of all annotations stand. */
export const ANNOTATIONS = new RegExp(String.raw`^annotations\s*${BOTH}$`, 'u');
/** What only says how it looks. */
export const SKIPPED = /^(?:size\s*\[|annotations\s*\[)/u;
const PLAIN =
  /^(?!wardley|size|evolution|anchor|component|label|inertia|evolve|pipeline|note|annotation|accelerator|deaccelerator|build|buy|outsource|market|title|acc(?:Title|Descr))[A-Za-z]\w*(?:[ -]\w+)*$/u;
export const isPlainName = (name: string): boolean => PLAIN.test(name);
