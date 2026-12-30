/** The words for a design for DynamoDB, in each language. */
import type { DynamoProblem, DynamoTitles } from '@meguri-dev/core/internal';

/** What it is about, and what is wrong with it: the name of an attribute, an index or an item. */
type Said = (name: string, what: string) => string;
export type DynamoWords = {
  /** The part of the panel for the page. */
  dynamo: string;
  /** What is read, with how it is found. */
  dynamoReads: string;
  dynamoProblems: string;
  dynamoProblem: Readonly<Record<DynamoProblem['kind'], Said>>;
  /** Buttons that add a row to the card of each kind, and what stands in it at first. */
  addDynamoRow: Readonly<Record<'table' | 'item' | 'reads', string>>;
  dynamoRow: Readonly<Record<'table' | 'item' | 'reads', string>>;
  /** The text of the chosen row. */
  dynamoText: string;
  /** How a row of each kind is written. */
  dynamoHint: Readonly<Record<'table' | 'item' | 'reads', string>>;
  addDynamoItem: string;
  dynamoItem: string;
  /** Where it is read, and the condition for the keys. */
  dynamoFrom: string;
  dynamoKeys: string;
  /** The window that writes it out, and the item that opens it. */
  asDynamo: string;
  dynamoSheet: string;
  dynamoHintOut: string;
  dynamoCount: (count: number) => string;
  dynamoTitles: DynamoTitles;
  makeDynamo: string;
  makeDynamoHint: string;
};

export const DYNAMO_WORDS: Readonly<Record<'en' | 'ja' | 'zh', DynamoWords>> = {
  en: {
    dynamo: 'Design for DynamoDB',
    dynamoReads: 'How each access pattern is read',
    dynamoProblems: 'Check of the design',
    dynamoProblem: {
      unread: (row) => `The row “${row}” cannot be read.`,
      badName: (name) =>
        `“${name}” cannot be the name of a table or an index: DynamoDB takes 3 to 255 letters, digits, “_”, “-” and “.”.`,
      sameName: (name) => `“${name}” is there more than once.`,
      noKey: (table) => `“${table}” has no row for its key, such as “key: PK, SK”.`,
      keyParts: (index) =>
        `The key of “${index}” has too many or too few parts. A table has one partition key and up to one sort key, a global index up to four of each, and a local one needs a sort key.`,
      tooMany: (table) =>
        `“${table}” has too many indexes: 20 global ones, unless AWS allows more, and 5 local ones.`,
      localKey: (index) =>
        `The local index “${index}” needs the partition key of its table, and a table with a sort key.`,
      keyType: (index, name) => `“${name}” is a key of “${index}”, so it has to be S, N or B.`,
      noTable: (item) => `Write the table behind the name of “${item}”: “${item} in Shop”.`,
      noKeyValue: (item, name) => `“${item}” has no “${name}”, which is a key of its table.`,
      sameKey: (item, other) =>
        `“${item}” and “${other}” have the same key, so one writes over the other.`,
      onePartition: (item, value) =>
        `All of “${item}” have the partition key “${value}”. One partition takes only so many requests in a second.`,
      noItem: (read, item) => `“${read}”: there is no item “${item}”.`,
      noField: (read, name) => `“${read}”: the item has no “${name}”.`,
      scan: (read) =>
        `“${read}”: no key and no index finds it. The whole table would be read (Scan).`,
      numberInText: (read, name) =>
        `“${read}”: “${name}” is a number in a text key. Write it with zeros in front, or 10 comes before 9.`,
      filter: (read, names) =>
        `“${read}”: ${names} is not in the key, so more is read than is given back.`,
      others: (read) => `“${read}”: items of another kind are read with it.`,
      order: (read, name) => `“${read}”: the index is not in the order of “${name}”.`,
      partial: (read, index) =>
        `“${read}”: “${index}” does not have all attributes, so each item is read once more.`,
    },
    addDynamoRow: {
      table: 'Add an index',
      item: 'Add an attribute',
      reads: 'Add an access pattern',
    },
    dynamoRow: {
      table: 'GSI: GSIPK, GSISK',
      item: 'attribute: S',
      reads: 'New pattern',
    },
    dynamoText: 'Row',
    dynamoHint: {
      table:
        'key: PK, SK — the key of the table. GSI1: GSI1PK, GSI1SK — a global index. local LSI1: PK, createdAt — a local one. (KEYS_ONLY) or (INCLUDE name, total) at the end says what the index holds.',
      item: 'SK = ORDER#{orderedAt} — a key that is made of others. total: N — an attribute with its type.',
      reads:
        'Name: Order by customerId — what is known. orderedAt.. — from here to there. sorted orderedAt desc — the order. Customer + Order — several kinds at once.',
    },
    addDynamoItem: 'Add a kind of item',
    dynamoItem: 'Item',
    dynamoFrom: 'Read from',
    dynamoKeys: 'Condition for the keys',
    asDynamo: 'Export the DynamoDB design…',
    dynamoSheet: 'Design document (Markdown)',
    dynamoHintOut:
      'The tables on this page with their keys and indexes, billed per request. Nothing is sent to AWS.',
    dynamoCount: (count) =>
      count === 1
        ? 'One thing in the design may not be right yet. Close this window and choose nothing: the panel says what.'
        : `${String(count)} things in the design may not be right yet. Close this window and choose nothing: the panel says what.`,
    dynamoTitles: {
      reads: 'Access patterns',
      read: 'Access pattern',
      item: 'Item',
      by: 'Known',
      way: 'Read with',
      keys: 'Condition for the keys',
      notes: 'Notes',
      items: 'Items',
      fields: 'Other attributes',
    },
    makeDynamo: 'Make a text of the DynamoDB design',
    makeDynamoHint: 'The design can be changed as a text as well, beside the drawing.',
  },
  ja: {
    dynamo: 'DynamoDB の設計',
    dynamoReads: 'アクセスパターンごとの読み方',
    dynamoProblems: '設計の点検',
    dynamoProblem: {
      unread: (row) => `「${row}」の行が読み取れません。`,
      badName: (name) =>
        `「${name}」はテーブルや索引の名前に使えません。DynamoDB で使えるのは、3〜255 文字の英数字と「_」「-」「.」です。`,
      sameName: (name) => `「${name}」が 2 つ以上あります。`,
      noKey: (table) => `「${table}」にキーの行がありません。「key: PK, SK」のように書きます。`,
      keyParts: (index) =>
        `「${index}」のキーの数が合いません。テーブルはパーティションキー 1 つとソートキー 1 つまで、GSI はそれぞれ 4 つまで、LSI はソートキーが要ります。`,
      tooMany: (table) =>
        `「${table}」の索引が多すぎます。GSI は 20 個（AWS に頼めば増やせます）、LSI は 5 個までです。`,
      localKey: (index) =>
        `LSI「${index}」には、テーブルと同じパーティションキーと、テーブル側のソートキーが要ります。`,
      keyType: (index, name) =>
        `「${name}」は「${index}」のキーなので、型は S、N、B のどれかにします。`,
      noTable: (item) =>
        `「${item}」がどのテーブルのものか分かりません。「${item} in Shop」のように書きます。`,
      noKeyValue: (item, name) => `「${item}」に、テーブルのキー「${name}」がありません。`,
      sameKey: (item, other) => `「${item}」と「${other}」のキーが同じなので、互いに上書きします。`,
      onePartition: (item, value) =>
        `「${item}」はすべてパーティションキーが「${value}」です。1 つのパーティションが 1 秒に受けられる量には限りがあります。`,
      noItem: (read, item) => `「${read}」: 「${item}」という項目がありません。`,
      noField: (read, name) => `「${read}」: 項目に「${name}」がありません。`,
      scan: (read) =>
        `「${read}」: 使えるキーも索引もありません。テーブル全体を読むことになります（Scan）。`,
      numberInText: (read, name) =>
        `「${read}」: 「${name}」は文字のキーに入れた数値です。桁を 0 でそろえないと、10 が 9 より前に並びます。`,
      filter: (read, names) =>
        `「${read}」: ${names} はキーに無いので、返すより多くの項目を読みます。`,
      others: (read) => `「${read}」: ほかの種類の項目も一緒に読みます。`,
      order: (read, name) => `「${read}」: 索引は「${name}」の順に並んでいません。`,
      partial: (read, index) =>
        `「${read}」: 「${index}」には全部の属性が無いので、1 件ずつ読み直します。`,
    },
    addDynamoRow: { table: '索引を足す', item: '属性を足す', reads: 'アクセスパターンを足す' },
    dynamoRow: {
      table: 'GSI: GSIPK, GSISK',
      item: 'attribute: S',
      reads: '新しい読み方',
    },
    dynamoText: '行',
    dynamoHint: {
      table:
        'key: PK, SK はテーブルのキー、GSI1: GSI1PK, GSI1SK は GSI、local LSI1: PK, createdAt は LSI です。最後に (KEYS_ONLY) や (INCLUDE name, total) と書くと、索引に入れる属性を絞れます。',
      item: 'SK = ORDER#{orderedAt} はほかの値から作るキー、total: N は属性と型です。',
      reads:
        '名前: 注文 by customerId で、分かっている値を書きます。orderedAt.. は範囲、sorted orderedAt desc は並び順、顧客 + 注文 はまとめて読む形です。',
    },
    addDynamoItem: '項目の種類を足す',
    dynamoItem: '項目',
    dynamoFrom: '読む所',
    dynamoKeys: 'キーの条件',
    asDynamo: 'DynamoDB の設計を書き出す…',
    dynamoSheet: '設計書（Markdown）',
    dynamoHintOut:
      'このページのテーブルと、キー、索引です。料金はリクエスト単位の設定で書き出します。AWS には何も送りません。',
    dynamoCount: (count) =>
      `設計に、確かめたほうがよい所が ${String(count)} 件あります。この窓を閉じて何も選ばずにいると、パネルに出ます。`,
    dynamoTitles: {
      reads: 'アクセスパターン',
      read: 'アクセスパターン',
      item: '項目',
      by: '分かっている値',
      way: '読み方',
      keys: 'キーの条件',
      notes: '注意',
      items: '項目の種類',
      fields: 'ほかの属性',
    },
    makeDynamo: 'DynamoDB の設計をテキストにする',
    makeDynamoHint: '図の横で、設計をテキストでも直せるようになります。',
  },
  zh: {
    dynamo: 'DynamoDB 设计',
    dynamoReads: '各访问模式的读取方式',
    dynamoProblems: '检查设计',
    dynamoProblem: {
      unread: (row) => `无法读取“${row}”这一行。`,
      badName: (name) =>
        `“${name}”不能作为表或索引的名称。DynamoDB 允许 3 到 255 个字母、数字、“_”、“-”和“.”。`,
      sameName: (name) => `有多个“${name}”。`,
      noKey: (table) => `“${table}”没有键的行，例如“key: PK, SK”。`,
      keyParts: (index) =>
        `“${index}”的键数量不对。表有一个分区键和最多一个排序键，GSI 各最多四个，LSI 需要排序键。`,
      tooMany: (table) =>
        `“${table}”的索引过多：GSI 最多 20 个（可向 AWS 申请增加），LSI 最多 5 个。`,
      localKey: (index) => `LSI“${index}”需要与表相同的分区键，并且表要有排序键。`,
      keyType: (index, name) => `“${name}”是“${index}”的键，类型必须是 S、N 或 B。`,
      noTable: (item) => `不知道“${item}”属于哪个表。请写成“${item} in Shop”。`,
      noKeyValue: (item, name) => `“${item}”没有表的键“${name}”。`,
      sameKey: (item, other) => `“${item}”和“${other}”的键相同，会互相覆盖。`,
      onePartition: (item, value) =>
        `所有“${item}”的分区键都是“${value}”。一个分区每秒能处理的请求有限。`,
      noItem: (read, item) => `“${read}”：没有名为“${item}”的项目。`,
      noField: (read, name) => `“${read}”：项目中没有“${name}”。`,
      scan: (read) => `“${read}”：没有可用的键或索引，需要读取整个表（Scan）。`,
      numberInText: (read, name) =>
        `“${read}”：“${name}”是放在文本键中的数字。请在前面补零，否则 10 会排在 9 前面。`,
      filter: (read, names) => `“${read}”：${names} 不在键中，因此读取的项目比返回的多。`,
      others: (read) => `“${read}”：会同时读取其他种类的项目。`,
      order: (read, name) => `“${read}”：索引不是按“${name}”排序的。`,
      partial: (read, index) => `“${read}”：“${index}”不包含所有属性，因此每个项目要再读一次。`,
    },
    addDynamoRow: { table: '添加索引', item: '添加属性', reads: '添加访问模式' },
    dynamoRow: {
      table: 'GSI: GSIPK, GSISK',
      item: 'attribute: S',
      reads: '新的访问模式',
    },
    dynamoText: '行',
    dynamoHint: {
      table:
        'key: PK, SK 是表的键，GSI1: GSI1PK, GSI1SK 是 GSI，local LSI1: PK, createdAt 是 LSI。末尾写 (KEYS_ONLY) 或 (INCLUDE name, total) 可以限定索引包含的属性。',
      item: 'SK = ORDER#{orderedAt} 是由其他值组成的键，total: N 是属性及其类型。',
      reads:
        '名称: 订单 by customerId 写出已知的值。orderedAt.. 是范围，sorted orderedAt desc 是顺序，客户 + 订单 是一次读取多种项目。',
    },
    addDynamoItem: '添加项目种类',
    dynamoItem: '项目',
    dynamoFrom: '读取位置',
    dynamoKeys: '键的条件',
    asDynamo: '导出 DynamoDB 设计…',
    dynamoSheet: '设计文档（Markdown）',
    dynamoHintOut: '此页面的表及其键和索引，按请求计费。不会向 AWS 发送任何内容。',
    dynamoCount: (count) =>
      `设计中有 ${String(count)} 处可能需要确认。关闭此窗口并且不选择任何内容，面板会显示详情。`,
    dynamoTitles: {
      reads: '访问模式',
      read: '访问模式',
      item: '项目',
      by: '已知的值',
      way: '读取方式',
      keys: '键的条件',
      notes: '注意',
      items: '项目种类',
      fields: '其他属性',
    },
    makeDynamo: '把 DynamoDB 设计转为文本',
    makeDynamoHint: '之后可以在图旁边用文本修改设计。',
  },
};
